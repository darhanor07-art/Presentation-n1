/**
 * MX — marvix-style motion engine. Dependency-free, offline, ES2017, one global `MX`.
 *
 * CORE IDEA: state is a PURE FUNCTION OF TIME. Every animated value is a keyframe list; `reel.seek(ms)` writes the
 * exact inline styles for that ms. No CSS transitions/animations, no Date, no Math.random (use MX.rand) -> capture,
 * scrubbing and slide-jumps are deterministic. `reel.play()` only drives seek() from requestAnimationFrame.
 *
 * PAGE CONTRACT (always present): window.MX.seek(ms), window.MX.ready (Promise: fonts + <img> decoded), window.MX.duration.
 *   ?capture=1  -> stage rendered 1:1 at w x h, no autoplay, no UI.   Otherwise stage is letterboxed to the window:
 *   f = min(innerWidth/W, innerHeight/H). Keys: Space play/pause, Left/Right step 1 frame, R restart.
 *
 * const reel = MX.reel({stage:'#stage', w:1080, h:1920, duration:6350, fps:60, loop:true, ui:true});
 * const A = reel.scene('#A', {start:0, end:2033, t0:0});  // visible only in [start,end) -> hard cuts; times below are SCENE-LOCAL (0 = t0, default start)
 * A.cam({scale:[[0,1.2],[1100,1,'outCubic']]}, {origin:'50% 40%'});   // scene camera (.mx-cam wrapper around scene children)
 * A.anim('#pill', {scale:[[30,0.03],[450,1,'inOut']]}, {origin:'0% 50%', autoMB:{k:.5, axis:'x', max:60}});
 *   keyframes: [[tMs, value, easeOfSegmentEndingHere?], ...]; before first key -> first value, after last -> last value.
 *   channels: x y (px) | scale sx sy | rot (deg) | rx ry (deg, perspective 1600px) | opacity | blur (px) | mbx mby (directional
 *   motion blur px, per-element SVG feGaussianBlur) | ls (letter-spacing em) | clipL clipR clipT clipB (inset %) | draw (0..1,
 *   SVG stroke-dashoffset of all geometry inside) | color bg fill ('#rrggbb'|rgb()|rgba(), lerped in sRGB) | grad (0..1 -> --g).
 *   A channel may also be a function (localMs) -> number|colour. Transform order: translate rotate rotateX/Y scale.
 *   autoMB:{k,axis:'x'|'y'|'xy',max} adds motion blur ~ channel speed (px/frame * k), analytic from the keys at time t.
 * Easings: linear in out inOut ease std emph outQuad outCubic outQuart outQuint outExpo outCirc inQuad inCubic inQuart
 *   inOutCubic inOutQuint outBack step, or 'cubic-bezier(a,b,c,d)'. (MX.ease(name) -> fn(p)).
 * Text (scene methods, el = element or selector): MX.split(el,'words'|'chars'); scene.karaoke(el,times,{from,to,dur,fade,blur,ease});
 *   scene.typeChars(el,{at,per,dur,fromColor,fromY,fromScale,fromBlur,order}); scene.decode(el,{at,dur,charset});
 *   scene.track(el,{at,dur,from,to,ease}); scene.marker(el,{at,dur,ease,color,mode:'behind'|'invert'});
 *   scene.swap(slot,[{text,at}],{out,in}).
 * Objects: scene.pop(el,{at,peak,up,settle}); scene.draw(svgEl,{at,dur,ease}); scene.strike(el,{at,dur}); scene.tiles(el,{...});
 *   scene.wipeBy(el,{at,dur,from}); scene.doors(elL,elR,{at,dur}); scene.on(fn(localMs)) custom hook.
 * MX.reel options: autoplay:false -> play() is not started after MX.ready (deck/gallery drives seek itself); ?capture=1 never autoplays.
 *   fadeFromBlack({at,dur,ease:'linear'}); wipeBy/whip distances use the stage element's own size (offsetWidth/Height, fallback w/h);
 *   scene.tiles(el,{cols,rows,w,h,x,y,...}) also builds inside a display:none scene (geometry from w/h/x/y or the element's CSS).
 * Reel transitions (overlay/world effects, pure in t): reel.flash({at,glow,white,fade}) reel.blurCut({at,hold,px})
 *   reel.defocus({at,in,out,px}) reel.whip({at,dir,dur}) reel.fadeFromBlack({at,dur}); reel.on(fn(ms)).
 * Overlays: MX.grain(target,{opacity,fps}) MX.vignette(target,{strength}) MX.furniture(target,{rails,barcode,tabs,dots,ticks}).
 * MX.rand(seed) -> deterministic () => [0,1).
 */
(function (global) {
  'use strict';
  var qs = new URLSearchParams(location.search);
  var CAPTURE = qs.get('capture') === '1';
  document.documentElement.classList.add('mx');
  if (CAPTURE) document.documentElement.classList.add('mx-capture');

  /* ---------------------------------------------------------------- easings */
  function bez(x1, y1, x2, y2) {
    var cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    var cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    function sx(t) { return ((ax * t + bx) * t + cx) * t; }
    function sy(t) { return ((ay * t + by) * t + cy) * t; }
    function dx(t) { return (3 * ax * t + 2 * bx) * t + cx; }
    return function (x) {
      if (x <= 0) return 0; if (x >= 1) return 1;
      var t = x, i, e, d;
      for (i = 0; i < 8; i++) {
        e = sx(t) - x; if (Math.abs(e) < 1e-6) return sy(t);
        d = dx(t); if (Math.abs(d) < 1e-6) break; t -= e / d;
      }
      var lo = 0, hi = 1; t = x;
      for (i = 0; i < 48; i++) {
        e = sx(t); if (Math.abs(e - x) < 1e-6) break;
        if (x > e) lo = t; else hi = t; t = (lo + hi) / 2;
      }
      return sy(t);
    };
  }
  var BZ = {
    in: [.42, 0, 1, 1], out: [0, 0, .58, 1], inOut: [.42, 0, .58, 1], ease: [.25, .1, .25, 1], std: [.4, 0, .2, 1], emph: [.2, 0, 0, 1],
    outQuad: [.25, .46, .45, .94], outCubic: [.215, .61, .355, 1], outQuart: [.165, .84, .44, 1], outQuint: [.23, 1, .32, 1],
    outExpo: [.19, 1, .22, 1], outCirc: [.075, .82, .165, 1], inQuad: [.55, .085, .68, .53], inCubic: [.55, .055, .675, .19],
    inQuart: [.895, .03, .685, .22], inOutCubic: [.645, .045, .355, 1], inOutQuint: [.86, 0, .07, 1]
  };
  var EASE = { linear: function (p) { return p; } };
  Object.keys(BZ).forEach(function (k) { EASE[k] = bez.apply(null, BZ[k]); });
  EASE.outBack = function (p) { var c1 = 1.7, c3 = c1 + 1, q = p - 1; return 1 + c3 * q * q * q + c1 * q * q; };
  EASE.step = function (p) { return p < 1 ? 0 : 1; };
  function getEase(n) {
    if (!n) return EASE.linear;
    if (typeof n === 'function') return n;
    if (EASE[n]) return EASE[n];
    var m = /^cubic-bezier\(([^)]+)\)$/.exec(n);
    if (m) { var a = m[1].split(',').map(Number); return (EASE[n] = bez(a[0], a[1], a[2], a[3])); }
    throw new Error('MX: unknown easing ' + n);
  }

  /* ----------------------------------------------------------------- colour */
  var CC = {};
  function parseColor(s) {
    if (CC[s]) return CC[s];
    var m, r;
    if ((m = /^#([0-9a-f]{3})$/i.exec(s))) r = [parseInt(m[1][0] + m[1][0], 16), parseInt(m[1][1] + m[1][1], 16), parseInt(m[1][2] + m[1][2], 16), 1];
    else if ((m = /^#([0-9a-f]{6})$/i.exec(s))) r = [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16), 1];
    else if ((m = /^rgba?\(([^)]+)\)$/i.exec(s))) { var p = m[1].split(/[ ,\/]+/).filter(Boolean).map(Number); r = [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; }
    else throw new Error('MX: bad colour ' + s);
    return (CC[s] = r);
  }
  function fmtColor(c) {
    var a = Math.round(c[3] * 1000) / 1000;
    return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + a + ')';
  }
  function lerpV(a, b, e) {
    if (typeof a === 'number') return a + (b - a) * e;
    var A = parseColor(a), B = parseColor(b);
    return [A[0] + (B[0] - A[0]) * e, A[1] + (B[1] - A[1]) * e, A[2] + (B[2] - A[2]) * e, A[3] + (B[3] - A[3]) * e];
  }
  function evalKeys(keys, t) {
    if (typeof keys === 'function') return keys(t);
    var n = keys.length;
    if (t <= keys[0][0]) return typeof keys[0][1] === 'string' ? parseColor(keys[0][1]) : keys[0][1];
    for (var i = 1; i < n; i++) {
      var k = keys[i];
      if (t < k[0]) {
        var a = keys[i - 1], dt = k[0] - a[0], p = dt > 0 ? (t - a[0]) / dt : 1;
        return lerpV(a[1], k[1], getEase(k[2])(p));
      }
    }
    var l = keys[n - 1][1]; return typeof l === 'string' ? parseColor(l) : l;
  }

  /* -------------------------------------------------------------------- rand */
  function rand(seed) {
    var a = (seed | 0) + 0x6D2B79F5;
    return function () {
      a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ------------------------------------------------------------------ helpers */
  var $ = function (s, root) { return typeof s === 'string' ? (root || document).querySelector(s) : s; };
  var $$ = function (s, root) { return typeof s === 'string' ? Array.prototype.slice.call((root || document).querySelectorAll(s)) : [s]; };
  function mk(tag, cls, parent, ns) {
    var e = ns ? document.createElementNS(ns, tag) : document.createElement(tag);
    if (cls) e.setAttribute('class', cls); if (parent) parent.appendChild(e); return e;
  }
  var SVGNS = 'http://www.w3.org/2000/svg';
  var defs = null, uid = 0;
  function getDefs() {
    if (!defs) {
      var s = mk('svg', 'mx-defs', document.body, SVGNS); s.setAttribute('width', '0'); s.setAttribute('height', '0');
      defs = mk('defs', null, s, SVGNS);
    }
    return defs;
  }
  function mbFilter(region) {
    var f = mk('filter', null, getDefs(), SVGNS), id = 'mxmb' + (++uid);
    f.setAttribute('id', id); f.setAttribute('color-interpolation-filters', 'sRGB');
    var r = region || [-.5, -.5, 2, 2];
    f.setAttribute('x', r[0] * 100 + '%'); f.setAttribute('y', r[1] * 100 + '%'); f.setAttribute('width', r[2] * 100 + '%'); f.setAttribute('height', r[3] * 100 + '%');
    var g = mk('feGaussianBlur', null, f, SVGNS); g.setAttribute('stdDeviation', '0 0');
    return { id: id, g: g };
  }

  /* ------------------------------------------------------------------- Track */
  // One Track per element: merged channels -> inline style, pure function of local time.
  var TR_CH = { x: 1, y: 1, scale: 1, sx: 1, sy: 1, rot: 1, rx: 1, ry: 1 };
  function Track(el, fps) { this.el = el; this.ch = {}; this.opts = {}; this.fps = fps; this.last = {}; this.mb = null; this.dl = null; }
  Track.prototype.add = function (channels, opts) {
    for (var k in channels) this.ch[k] = channels[k];
    if (opts) { for (var o in opts) this.opts[o] = opts[o]; if (opts.origin) this.el.style.transformOrigin = opts.origin; }
    if (this.opts.autoMB && !this.mb) this.mb = mbFilter();
  };
  Track.prototype.set = function (prop, val) { if (this.last[prop] !== val) { this.last[prop] = val; this.el.style[prop] = val; } };
  Track.prototype.apply = function (t) {
    var ch = this.ch, v = {}, k;
    for (k in ch) v[k] = evalKeys(ch[k], t);
    var tf = '', has3 = ('rx' in v) || ('ry' in v);
    if (('x' in v) || ('y' in v) || ('scale' in v) || ('sx' in v) || ('sy' in v) || ('rot' in v) || has3) {
      if (has3) tf += 'perspective(1600px) ';
      tf += 'translate(' + (v.x || 0) + 'px,' + (v.y || 0) + 'px)';
      if ('rot' in v) tf += ' rotate(' + v.rot + 'deg)';
      if ('rx' in v) tf += ' rotateX(' + v.rx + 'deg)';
      if ('ry' in v) tf += ' rotateY(' + v.ry + 'deg)';
      var s = ('scale' in v) ? v.scale : 1;
      tf += ' scale(' + s * (('sx' in v) ? v.sx : 1) + ',' + s * (('sy' in v) ? v.sy : 1) + ')';
      this.set('transform', tf);
    }
    if ('opacity' in v) this.set('opacity', v.opacity);
    var f = '';
    if ('blur' in v && v.blur > 0.01) f += 'blur(' + v.blur.toFixed(3) + 'px) ';
    var mbx = v.mbx || 0, mby = v.mby || 0;
    if (this.mb) {
      var a = this.opts.autoMB, ax = a.axis || 'x', kk = a.k == null ? .5 : a.k, mx = a.max == null ? 60 : a.max, d = 4;
      var perFrame = 1000 / this.fps;
      if (ax.indexOf('x') >= 0 && ch.x) mbx += Math.min(mx, Math.abs(evalKeys(ch.x, t + d) - evalKeys(ch.x, t - d)) / (2 * d) * perFrame * kk);
      if (ax.indexOf('y') >= 0 && ch.y) mby += Math.min(mx, Math.abs(evalKeys(ch.y, t + d) - evalKeys(ch.y, t - d)) / (2 * d) * perFrame * kk);
    }
    if ((('mbx' in v) || ('mby' in v) || this.mb)) {
      if (!this.mb) this.mb = mbFilter();
      if (mbx > .05 || mby > .05) { this.mb.g.setAttribute('stdDeviation', mbx.toFixed(3) + ' ' + mby.toFixed(3)); f += 'url(#' + this.mb.id + ')'; }
    }
    if (('blur' in v) || this.mb) this.set('filter', f.trim() || 'none');
    if ('ls' in v) this.set('letterSpacing', v.ls + 'em');
    if (('clipL' in v) || ('clipR' in v) || ('clipT' in v) || ('clipB' in v))
      this.set('clipPath', 'inset(' + (v.clipT || 0) + '% ' + (v.clipR || 0) + '% ' + (v.clipB || 0) + '% ' + (v.clipL || 0) + '%)');
    if ('color' in v) this.set('color', fmtColor(v.color));
    if ('bg' in v) this.set('backgroundColor', fmtColor(v.bg));
    if ('fill' in v) this.set('fill', fmtColor(v.fill));
    if ('grad' in v && this.last['--g'] !== v.grad) { this.last['--g'] = v.grad; this.el.style.setProperty('--g', v.grad); }
    if ('draw' in v) {
      if (!this.dl) this.dl = $$('path,line,polyline,polygon,circle,ellipse,rect', this.el).concat(/^(path|line|polyline|polygon|circle|ellipse|rect)$/i.test(this.el.tagName) ? [this.el] : [])
        .map(function (e) { var L = 0; try { L = e.getTotalLength(); } catch (x) { } return [e, L]; });
      for (var i = 0; i < this.dl.length; i++) {
        var e = this.dl[i][0], L = this.dl[i][1] + 1;
        e.style.strokeDasharray = L; e.style.strokeDashoffset = (L * (1 - v.draw)).toFixed(3);
        e.style.visibility = v.draw <= 0 ? 'hidden' : '';
      }
    }
  };

  /* -------------------------------------------------------------------- Split */
  function split(el, mode) {
    el = $(el); mode = mode || 'words';
    var cls = mode === 'chars' ? 'mx-c' : 'mx-w';
    if (el.dataset.mxSplit === mode) return Array.prototype.slice.call(el.querySelectorAll('.' + cls));
    if (el.dataset.mxSplit) throw new Error('MX.split: already split as ' + el.dataset.mxSplit);
    el.dataset.mxSplit = mode;
    (function walk(node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (c) {
        if (c.nodeType === 3) {
          var frag = document.createDocumentFragment();
          c.nodeValue.split(/(\s+)/).forEach(function (tok) {
            if (!tok) return;
            if (/^\s+$/.test(tok)) { frag.appendChild(document.createTextNode(tok)); return; }
            if (mode === 'words') { var w = mk('span', 'mx-w'); w.textContent = tok; frag.appendChild(w); }
            else {
              var wrap = mk('span', 'mx-word');
              Array.from(tok).forEach(function (ch) { var s = mk('span', 'mx-c', wrap); s.textContent = ch; });
              frag.appendChild(wrap);
            }
          });
          node.replaceChild(frag, c);
        } else if (c.nodeType === 1 && c.tagName !== 'BR') walk(c);
      });
    })(el);
    return Array.prototype.slice.call(el.querySelectorAll('.' + cls));
  }

  /* -------------------------------------------------------------------- Scene */
  function Scene(reel, el, o) {
    this.reel = reel; this.el = el; this.start = o.start; this.end = o.end; this.t0 = o.t0 == null ? o.start : o.t0; this.tracks = new Map(); this.hooks = []; this.vis = null;
    var cam = el.querySelector(':scope > .mx-cam');
    if (!cam) { cam = mk('div', 'mx-cam'); while (el.firstChild) cam.appendChild(el.firstChild); el.appendChild(cam); }
    this.camEl = cam; el.classList.add('mx-scene');
  }
  Scene.prototype.resolve = function (s) { var r = typeof s === 'string' ? (this.el.querySelector(s) || document.querySelector(s)) : s; if (!r) throw new Error('MX: not found ' + s); return r; };
  Scene.prototype.track_ = function (el) {
    var t = this.tracks.get(el); if (!t) { t = new Track(el, this.reel.fps); this.tracks.set(el, t); } return t;
  };
  Scene.prototype.anim = function (sel, channels, opts) {
    var self = this;
    (typeof sel === 'string' ? $$(sel, this.el) : [sel]).forEach(function (e) { self.track_(e).add(channels, opts); });
    return this;
  };
  Scene.prototype.cam = function (channels, opts) { this.track_(this.camEl).add(channels, opts || {}); return this; };
  Scene.prototype.on = function (fn) { this.hooks.push(fn); return this; };
  Scene.prototype.apply = function (lt) {
    this.tracks.forEach(function (tr) { tr.apply(lt); });
    for (var i = 0; i < this.hooks.length; i++) this.hooks[i](lt);
  };

  /* text tools */
  Scene.prototype.karaoke = function (el, times, o) {
    o = o || {}; var words = split(this.resolve(el), 'words'), self = this, from = o.from || '#c8bdb2', to = o.to || '#151107';
    var num = function (v, i, d) { return Array.isArray(v) ? v[i] : (v == null ? d : v); };
    words.forEach(function (w, i) {
      var ti = times[Math.min(i, times.length - 1)], dur = num(o.dur, i, 150), fade = num(o.fade, i, 60), bl = o.blur == null ? 4 : o.blur;
      self.track_(w).add({
        opacity: [[ti, 0], [ti + fade, 1, 'linear']], blur: [[ti, bl], [ti + fade, 0, 'linear']],
        color: [[ti, from], [ti + dur, to, o.ease || 'out']]
      });
    });
    return this;
  };
  Scene.prototype.typeChars = function (el, o) {
    el = this.resolve(el); var chars = split(el, 'chars'), self = this, n = chars.length, cs = getComputedStyle(el).color;
    var per = o.per == null ? 45 : o.per, dur = o.dur == null ? 120 : o.dur, order = o.order || 'ltr', fy = o.fromY == null ? -10 : o.fromY;
    chars.forEach(function (c, i) {
      var rank = Array.isArray(order) ? order.indexOf(i) : i, d = o.at + rank * per, ch = {
        opacity: [[d, 0], [d + dur * .5, 1, 'linear']], y: [[d, fy], [d + dur, 0, 'outCubic']]
      };
      if (o.fromScale) ch.scale = [[d, o.fromScale], [d + dur, 1, 'outCubic']];
      if (o.fromBlur) ch.blur = [[d, o.fromBlur], [d + dur, 0, 'linear']];
      if (o.fromColor) ch.color = [[d, o.fromColor], [d + dur, cs, 'out']];
      self.track_(c).add(ch);
    });
    return this;
  };
  Scene.prototype.decode = function (el, o) {
    el = this.resolve(el); var chars = split(el, 'chars'), cs = getComputedStyle(el).color, n = chars.length;
    var cset = Array.from(o.charset || 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789#%&*+?'), at = o.at, dur = o.dur == null ? 320 : o.dur;
    var orig = chars.map(function (c) { c.style.setProperty('--mx-c', cs); return c.textContent; });
    this.hooks.push(function (lt) {
      el.style.visibility = lt < at ? 'hidden' : '';
      var q = Math.floor((lt - at) / 40);
      chars.forEach(function (c, i) {
        var lock = at + dur * (i + 1) / n, on = lt >= at && lt < lock;
        if (on) { c.classList.add('mx-scr'); c.setAttribute('data-s', cset[Math.floor(rand(i * 131 + q * 7919 + 1)() * cset.length)]); }
        else { c.classList.remove('mx-scr'); c.removeAttribute('data-s'); }
      });
    });
    return this;
  };
  Scene.prototype.track = function (el, o) {
    return this.anim(el, { ls: [[o.at, o.from == null ? .08 : o.from], [o.at + (o.dur || 400), o.to || 0, o.ease || 'outQuad']] });
  };
  Scene.prototype.marker = function (el, o) {
    el = this.resolve(el); var cs = el.style;
    if (getComputedStyle(el).position === 'static') cs.position = 'relative'; cs.isolation = 'isolate';
    var bar = mk('span', 'mx-mk-bar'); bar.style.background = o.color || '#ffd84a'; el.insertBefore(bar, el.firstChild);
    var key = { clipR: [[o.at, 100], [o.at + (o.dur || 400), 0, o.ease || 'outCubic']] };
    this.track_(bar).add(key);
    if (o.mode === 'invert') {
      var inv = mk('span', 'mx-mk-inv'); inv.setAttribute('aria-hidden', 'true');
      Array.prototype.slice.call(el.childNodes).forEach(function (c) { if (c !== bar) inv.appendChild(c.cloneNode(true)); });
      el.appendChild(inv); this.track_(inv).add(key);
    }
    return this;
  };
  Scene.prototype.swap = function (slot, items, o) {
    slot = this.resolve(slot); o = o || {}; var self = this, oi = o.out == null ? 80 : o.out, ii = o.in == null ? 120 : o.in;
    slot.classList.add('mx-swap'); slot.textContent = '';
    items.forEach(function (it, i) {
      var s = mk('span', 'mx-swap-i', slot); s.textContent = it.text; var next = items[i + 1];
      var ch = { opacity: [[it.at, 0], [it.at + ii, 1, 'linear']], blur: [[it.at, 6], [it.at + ii, 0, 'linear']], y: [[it.at, 8], [it.at + ii, 0, 'outCubic']] };
      if (next) {
        ch.opacity.push([next.at, 1], [next.at + oi, 0, 'linear']); ch.blur.push([next.at, 0], [next.at + oi, 6, 'linear']);
      }
      self.track_(s).add(ch);
    });
    return this;
  };

  /* object helpers */
  Scene.prototype.pop = function (el, o) {
    var at = o.at, up = o.up == null ? 315 : o.up, st = o.settle == null ? 300 : o.settle;
    return this.anim(el, { scale: [[at, 0], [at + up, o.peak || 1.04, 'outCubic'], [at + up + st, 1, 'inOut']], opacity: [[0, 0], [at, 1, 'step']] });
  };
  Scene.prototype.draw = function (el, o) { return this.anim(el, { draw: [[o.at, 0], [o.at + (o.dur || 400), 1, o.ease || 'outCubic']] }); };
  Scene.prototype.strike = function (el, o) {
    el = this.resolve(el); if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    var s = mk('svg', 'mx-strike', el, SVGNS); s.setAttribute('viewBox', '0 0 100 100'); s.setAttribute('preserveAspectRatio', 'none');
    var l = mk('line', null, s, SVGNS); l.setAttribute('x1', 0); l.setAttribute('y1', 100); l.setAttribute('x2', 100); l.setAttribute('y2', 0);
    l.setAttribute('vector-effect', 'non-scaling-stroke');
    return this.draw(s, o);
  };
  Scene.prototype.tiles = function (el, o) {
    el = this.resolve(el); var cols = o.cols || 5, rows = o.rows || 5, R = rand(o.seed || 7), self = this;
    var img = el.tagName === 'IMG' ? el.src : getComputedStyle(el).backgroundImage.replace(/^url\(["']?|["']?\)$/g, '');
    // geometry works while the scene is display:none: offset* are 0 there, so fall back to o.w/o.h/o.x/o.y, then to the element's CSS values
    var cs = getComputedStyle(el), pf = function (v) { return parseFloat(v) || 0; };
    var EW = o.w || el.offsetWidth || pf(cs.width), EH = o.h || el.offsetHeight || pf(cs.height), EX = o.x != null ? o.x : (el.offsetLeft || pf(cs.left)), EY = o.y != null ? o.y : (el.offsetTop || pf(cs.top));
    var box = mk('div', 'mx-tiles', el.parentNode);
    box.style.cssText = 'position:absolute;left:' + EX + 'px;top:' + EY + 'px;width:' + EW + 'px;height:' + EH + 'px';
    el.style.visibility = 'hidden'; el.style.backgroundImage = 'none';
    var tw = EW / cols, th = EH / rows, sp = o.spread == null ? .1 : o.spread, dur = o.dur || 400, st = o.stagger == null ? 15 : o.stagger;
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      var t = mk('div', 'mx-tile', box), i = r * cols + c;
      t.style.cssText = 'position:absolute;left:' + c * tw + 'px;top:' + r * th + 'px;width:' + tw + 'px;height:' + th + 'px;background-image:url("' + img + '");background-size:' + cols * 100 + '% ' + rows * 100 + '%;background-position:' + (cols > 1 ? c / (cols - 1) * 100 : 0) + '% ' + (rows > 1 ? r / (rows - 1) * 100 : 0) + '%';
      var d = (o.at || 0) + i * st, rx = (R() - .5) * 2 * sp * EW, ry = (R() - .5) * 2 * sp * EH, rr = (R() - .5) * 2 * (o.rot == null ? 15 : o.rot);
      self.track_(t).add({
        x: [[d, rx], [d + dur, 0, 'outCubic']], y: [[d, ry], [d + dur, 0, 'outCubic']], rot: [[d, rr], [d + dur, 0, 'outCubic']],
        blur: [[d, o.blur == null ? 8 : o.blur], [d + dur, 0, 'linear']], opacity: [[d, 0], [d + dur * .4, 1, 'linear']]
      });
    }
    return this;
  };
  Scene.prototype.wipeBy = function (el, o) {
    el = this.resolve(el); var from = o.from || 'right', dur = o.dur || 500, at = o.at, ease = getEase(o.ease || 'inOutCubic'), horiz = from === 'left' || from === 'right';
    var sign = (from === 'right' || from === 'bottom') ? 1 : -1, stg = this.reel.stage, rl = this.reel;
    var fn = function (lt) {
      var size = horiz ? el.offsetWidth : el.offsetHeight, span = horiz ? (stg.offsetWidth || rl.w) : (stg.offsetHeight || rl.h),   // relative to the stage element's own size
           p = ease(Math.max(0, Math.min(1, (lt - at) / dur)));
      return sign * (span - p * (span + size));
    };
    var ch = {}; ch[horiz ? 'x' : 'y'] = fn; this.track_(el).add(ch, { autoMB: { k: o.mb == null ? .35 : o.mb, axis: horiz ? 'x' : 'y', max: 50 } });
    return this;
  };
  Scene.prototype.doors = function (a, b, o) {
    a = this.resolve(a); b = this.resolve(b); var at = o.at, dur = o.dur || 600, ease = o.ease || 'inOutCubic';
    this.track_(a).add({ x: function (lt) { return -a.offsetWidth * getEase(ease)(Math.max(0, Math.min(1, (lt - at) / dur))); } });
    this.track_(b).add({ x: function (lt) { return b.offsetWidth * getEase(ease)(Math.max(0, Math.min(1, (lt - at) / dur))); } });
    return this;
  };

  /* --------------------------------------------------------------------- Reel */
  var cur = null;
  function Reel(o) {
    var self = this; cur = this;
    this.o = o; this.w = o.w; this.h = o.h; this.duration = o.duration; this.fps = o.fps || 60; this.loop = o.loop !== false;
    this.stage = $(o.stage || '#stage'); this.scenes = []; this.upd = []; this.t = 0; this.playing = false; this.raf = 0;
    var st = this.stage; st.classList.add('mx-stage'); st.style.width = this.w + 'px'; st.style.height = this.h + 'px';
    this.world = mk('div', 'mx-world');
    while (st.firstChild) this.world.appendChild(st.firstChild);
    st.appendChild(this.world);
    this.fxEl = mk('div', 'mx-fx', st);
    this.wf = null;
    global.addEventListener('resize', function () { self.fit(); }); this.fit();
    if (!CAPTURE && o.ui !== false) this.buildUI();
    if (!CAPTURE) document.addEventListener('keydown', function (e) {
      if (e.code === 'Space') { e.preventDefault(); self.playing ? self.pause() : self.play(); }
      else if (e.key === 'ArrowRight') { self.pause(); self.seek(Math.min(self.duration - 1, self.t + 1000 / self.fps)); }
      else if (e.key === 'ArrowLeft') { self.pause(); self.seek(Math.max(0, self.t - 1000 / self.fps)); }
      else if (e.key === 'r' || e.key === 'R') { self.seek(0); self.play(); }
    });
  }
  Reel.prototype.fit = function () {
    var st = this.stage;
    if (CAPTURE) { st.style.transform = 'none'; return; }
    var f = Math.min(innerWidth / this.w, innerHeight / this.h);
    st.style.transform = 'translate(' + (innerWidth - this.w * f) / 2 + 'px,' + (innerHeight - this.h * f) / 2 + 'px) scale(' + f + ')';
  };
  Reel.prototype.scene = function (sel, o) {
    var s = new Scene(this, $(sel, this.stage), o); this.scenes.push(s); s.el.style.display = 'none'; return s;
  };
  Reel.prototype.on = function (fn) { this.upd.push(fn); return this; };
  Reel.prototype.seek = function (ms) {
    ms = Math.max(0, Math.min(this.duration - 0.001, ms)); this.t = ms;
    for (var i = 0; i < this.scenes.length; i++) {
      var s = this.scenes[i], vis = ms >= s.start && ms < s.end;
      if (vis !== s.vis) { s.vis = vis; s.el.style.display = vis ? '' : 'none'; }
      if (vis) s.apply(ms - s.t0);
    }
    var w = { blur: 0, mby: 0, ty: 0 };
    for (i = 0; i < this.upd.length; i++) this.upd[i](ms, w);
    this.applyWorld(w);
    if (this.ui) { this.ui.r.value = ms; this.ui.t.textContent = (ms / 1000).toFixed(2) + ' / ' + (this.duration / 1000).toFixed(2) + ' s  f' + Math.round(ms * this.fps / 1000); }
  };
  Reel.prototype.applyWorld = function (w) {
    var el = this.world, f = '';
    if (w.blur > .01) f += 'blur(' + w.blur.toFixed(2) + 'px) ';
    if (w.mby > .05) {
      if (!this.wf) this.wf = mbFilter([-.1, -.3, 1.2, 1.6]);
      this.wf.g.setAttribute('stdDeviation', '0 ' + w.mby.toFixed(2)); f += 'url(#' + this.wf.id + ')';
    }
    f = f.trim() || 'none'; if (el.style.filter !== f) el.style.filter = f;
    var tf = w.ty ? 'translateY(' + w.ty + 'px)' : 'none'; if (el.style.transform !== tf) el.style.transform = tf;
  };
  Reel.prototype.play = function () {
    if (this.playing) return; var self = this; this.playing = true; var base = performance.now() - this.t;
    var loop = function (now) {
      if (!self.playing) return; var t = now - base;
      if (t >= self.duration) { if (self.loop) { base += self.duration * Math.floor(t / self.duration); t = now - base; } else { self.seek(self.duration); self.playing = false; return; } }
      self.seek(t); self.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  };
  Reel.prototype.pause = function () { this.playing = false; cancelAnimationFrame(this.raf); };
  Reel.prototype.buildUI = function () {
    var self = this, u = mk('div', 'mx-ui', document.body), b = mk('button', null, u), r = mk('input', null, u), t = mk('span', null, u);
    b.textContent = '⏯'; r.type = 'range'; r.min = 0; r.max = this.duration; r.step = 1;
    b.onclick = function () { self.playing ? self.pause() : self.play(); };
    r.oninput = function () { self.pause(); self.seek(+r.value); };
    this.ui = { r: r, t: t };
  };

  /* reel transitions: pure functions of t, added to the world / fx overlay */
  var clamp01 = function (x) { return x < 0 ? 0 : x > 1 ? 1 : x; };
  Reel.prototype.flash = function (o) {
    var at = o.at, glow = o.glow == null ? 170 : o.glow, white = o.white == null ? 150 : o.white, fade = o.fade == null ? 100 : o.fade;
    var d = mk('div', 'mx-flash', this.fxEl);
    this.upd.push(function (t) {
      var op = 0, g = 0, a = at - glow;
      if (t >= a && t < at) { g = (t - a) / glow; op = EASE.inQuad(g); }
      else if (t >= at && t < at + white) { g = 1; op = 1; }
      else if (t >= at + white && t < at + white + fade) { g = 1; op = 1 - (t - at - white) / fade; }
      d.style.opacity = op;
      d.style.background = t >= at && t < at + white ? '#fff' : 'radial-gradient(circle at 50% 50%,#fff ' + (g * 40) + '%,rgba(255,236,200,.85) ' + (g * 70) + '%,rgba(255,236,200,0) ' + (g * 100 + 5) + '%)';
    });
    return this;
  };
  Reel.prototype.blurCut = function (o) {
    var at = o.at, hold = o.hold == null ? 300 : o.hold, px = o.px == null ? 24 : o.px;
    this.upd.push(function (t, w) { var b = t < at ? EASE.inQuad(clamp01((t - (at - hold)) / hold)) : 1 - EASE.outQuad(clamp01((t - at) / hold)); w.blur = Math.max(w.blur, px * b); });
    return this;
  };
  Reel.prototype.defocus = function (o) {
    var at = o.at, i = o.in == null ? 50 : o.in, ou = o.out == null ? 500 : o.out, px = o.px == null ? 20 : o.px;
    this.upd.push(function (t, w) { var b = t < at + i ? clamp01((t - at) / i) : 1 - EASE.outCubic(clamp01((t - at - i) / ou)); w.blur = Math.max(w.blur, px * b); });
    return this;
  };
  Reel.prototype.whip = function (o) {
    var at = o.at, dur = o.dur == null ? 380 : o.dur, half = dur / 2, rl = this, s = o.dir === 'down' ? 1 : -1;
    this.upd.push(function (t, w) {
      if (t < at - half || t >= at + half) return;
      var H = rl.stage.offsetHeight || rl.h;   // relative to the stage element's own size
      var p, y, v;
      if (t < at) { p = (t - (at - half)) / half; y = s * H * .6 * EASE.inQuad(p); v = Math.abs(s * H * .6 * (EASE.inQuad(clamp01(p + .02)) - EASE.inQuad(clamp01(p - .02)))) * 0.5; }
      else { p = (t - at) / half; y = -s * H * .6 * (1 - EASE.outQuad(p)); v = Math.abs(H * .6 * (EASE.outQuad(clamp01(p + .02)) - EASE.outQuad(clamp01(p - .02)))) * 0.5; }
      w.ty += y; w.mby = Math.max(w.mby, Math.min(80, v * .4));
    });
    return this;
  };
  Reel.prototype.fadeFromBlack = function (o) {
    var at = o.at || 0, dur = o.dur == null ? 1600 : o.dur, d = mk('div', 'mx-black', this.fxEl), ez = getEase(o.ease || 'linear');   // default linear (finale fade)
    this.upd.push(function (t) { d.style.opacity = 1 - ez(clamp01((t - at) / dur)); });
    return this;
  };

  /* overlays */
  function ovTarget(t) { var r = cur, el = t ? $(t) : r.stage; return el; }
  function grain(target, o) {
    o = o || {}; var el = ovTarget(target), d = mk('div', 'mx-grain', el), id = 'mxg' + (++uid), fps = o.fps || 24;
    d.innerHTML = '<svg width="100%" height="100%" xmlns="' + SVGNS + '"><filter id="' + id + '" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="1" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter><rect width="100%" height="100%" filter="url(#' + id + ')"/></svg>';
    d.style.opacity = o.opacity == null ? .06 : o.opacity;
    var tb = d.querySelector('feTurbulence'), last = -1;
    cur.upd.push(function (t) { var q = Math.floor(t * fps / 1000) % 97; if (q !== last) { last = q; tb.setAttribute('seed', q + 1); } });
    return d;
  }
  function vignette(target, o) {
    o = o || {}; var d = mk('div', 'mx-vignette', ovTarget(target)); var s = o.strength == null ? .35 : o.strength;
    d.style.background = 'radial-gradient(ellipse at 50% 50%,rgba(0,0,0,0) 55%,rgba(0,0,0,' + s + ') 100%)'; return d;
  }
  function furniture(target, o) {
    o = o || {}; var el = ovTarget(target), box = mk('div', 'mx-furn', el), R = rand(o.seed || 3);
    (o.rails || []).forEach(function (r) {
      var l = mk('div', 'mx-rail', box); l.style.left = r.x + 'px'; l.style.top = (r.y || 0) + 'px'; l.style.height = (r.h || 600) + 'px';
      if (r.text) { var t = mk('span', 'mx-mono mx-micro', l); t.textContent = r.text; }
    });
    if (o.barcode) {
      var b = o.barcode, s = mk('svg', 'mx-barcode', box, SVGNS); s.setAttribute('viewBox', '0 0 ' + b.w + ' ' + b.h);
      s.style.cssText = 'position:absolute;left:' + b.x + 'px;top:' + b.y + 'px;width:' + b.w + 'px;height:' + b.h + 'px';
      for (var x = 0; x < b.w;) { var w = 1 + Math.floor(R() * 3), r = mk('rect', null, s, SVGNS); r.setAttribute('x', x); r.setAttribute('width', w); r.setAttribute('height', b.h); r.setAttribute('fill', b.color || '#111'); x += w + 1 + Math.floor(R() * 3); }
    }
    (o.tabs || []).forEach(function (tb) {
      var t = mk('span', 'mx-tab mx-mono mx-micro', box); t.textContent = tb.text; t.style.left = tb.x + 'px'; t.style.top = tb.y + 'px';
    });
    if (o.dots) {
      var d = o.dots; for (var i = 0; i < d.rows; i++) for (var j = 0; j < d.cols; j++) {
        var p = mk('i', 'mx-dot', box); p.style.left = d.x + j * d.gap + 'px'; p.style.top = d.y + i * d.gap + 'px';
      }
    }
    if (o.ticks) {
      var k = o.ticks, vert = k.dir === 'v';
      for (var n = 0; n < k.n; n++) {
        var tk = mk('i', 'mx-tick', box), big = n % 5 === 0;
        tk.style.left = (vert ? k.x : k.x + n * k.step) + 'px'; tk.style.top = (vert ? k.y + n * k.step : k.y) + 'px';
        tk.style.width = (vert ? (big ? k.len : k.len / 2) : 1) + 'px'; tk.style.height = (vert ? 1 : (big ? k.len : k.len / 2)) + 'px';
      }
    }
    return box;
  }

  /* ----------------------------------------------------------------- MX global */
  var MX = {
    reel: function (o) { var r = new Reel(o); MX.duration = r.duration; MX.current = r; r.seek(0); return r; },
    seek: function (ms) { if (cur) { cur.pause(); cur.seek(ms); } },
    duration: 0, capture: CAPTURE, ease: getEase, easings: EASE, split: split, rand: rand, grain: grain, vignette: vignette, furniture: furniture,
    lerpColor: function (a, b, e) { return fmtColor(lerpV(a, b, e)); }
  };
  var loaded = new Promise(function (res) { if (document.readyState === 'complete') res(); else global.addEventListener('load', res); });
  MX.ready = loaded.then(function () {
    var faces = []; document.fonts.forEach(function (f) { if (f.status === 'unloaded') faces.push(f.load().catch(function () { })); });
    return Promise.all(faces).then(function () { return document.fonts.ready; });
  }).then(function () {
    return Promise.all(Array.prototype.map.call(document.images, function (i) { return i.decode ? i.decode().catch(function () { }) : null; }));
  }).then(function () { if (cur) cur.seek(cur.t); if (cur && !CAPTURE && cur.o.autoplay !== false) cur.play(); return true; });
  global.MX = MX;
})(window);
