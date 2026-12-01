/* engine.js — scroll-scrubbed Canvas2D compositor for «Тоқтамайтын жаңбыр» (v2).
   Pipeline per frame: scene(s) -> offscreen buffers A/B -> HANDOFF transition compose -> post (grade, bloom, vignette, grain)
   -> DOM text (page-space items, time-based word entries triggered by scroll, no fade-outs).
   Deterministic: await MS.render(sVH, tSec) with ?capture=1 (entries derive their time from the capture scroll speed).
   Motion: eases are ported VERBATIM from the motionmaxxing runtime (measured-ease library). */
(function () {
  'use strict';
  const MS = window.MS = window.MS || {};
  const CAP = /[?&]capture=1/.test(location.search);
  const TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
  const lerp = (a, b, t) => a + (b - a) * t;
  const sm = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const eo = x => { x = clamp(x); return 1 - Math.pow(1 - x, 3); };
  const mod = (a, b) => ((a % b) + b) % b;
  const m = MS.m = { clamp, lerp, sm, eo, mod, TAU };
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  MS.rng = rng;
  MS.hash = str => { let h = 7; for (let i = 0; i < str.length; i++) h = Math.imul(h * 31 + str.charCodeAt(i), 2654435761) >>> 0; return h; };
  const mkc = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  MS.mkc = mkc;
  MS.C = { night: '#141B26', slate: '#26313F', steel: '#3D4C5E', rain: '#6E89A3', mist: '#C5D0DA', paper: '#EEF1F2', yel: '#F2C230', dim: '#C9962A', cy: '#5FD3C0', mustard: '#D6B23E' };

  /* ---------------- motionmaxxing measured eases (runtime/motion.js 18-41, verbatim) ---------------- */
  const powerOut = p => t => 1 - Math.pow(1 - t, p);
  const powerIn = p => t => Math.pow(t, p);
  const expoOut = k => { const d = 1 - Math.exp(-k); return t => (1 - Math.exp(-k * t)) / d; };
  const snapRamp = (w, tau) => { const n = w * (1 - Math.exp(-1 / tau)) + (1 - w); return t => (w * (1 - Math.exp(-t / tau)) + (1 - w) * t) / n; };
  const snapOver = (A, ta, td) => { const f = t => (1 + A * Math.exp(-t / td)) * (1 - Math.exp(-t / ta)); const n = f(1); return t => f(t) / n; };
  const spring = (c, om) => { const f = t => 1 - Math.exp(-c * t) * (Math.cos(om * t) + (c / om) * Math.sin(om * t)); const n = f(1); return t => f(t) / n; };
  const smoothP = p => t => { const a = Math.pow(t, p), b = Math.pow(1 - t, p); return a / (a + b); };
  const guard = f => t => (t <= 0 ? 0 : t >= 1 ? 1 : f(t));
  const EASE = MS.ease = {
    crashIn: guard(snapOver(2.0, 0.19, 0.218)),
    popOver: guard(spring(2.67, 4.36)),
    bounceHard: guard(spring(1.34, 5.07)),
    snapSettle: guard(snapRamp(0.942, 0.118)),
    softLand: guard(expoOut(3.41)),
    whip: guard(powerOut(2.52)),
    glide: guard(powerOut(1.7)),
    cruise: guard(t => t),
    softInOut: guard(smoothP(1.42)),
    gentleIn: guard(powerIn(2.07)),
    accelExit: guard(powerIn(2.6)),
    crashOut: guard(powerIn(3.97)),
  };
  MS.easeFrames = { crashIn: 10, popOver: 15, bounceHard: 22, snapSettle: 11, softLand: 12, whip: 7, glide: 10, cruise: 9, softInOut: 9, gentleIn: 9, accelExit: 13, crashOut: 17 };
  const E = EASE, FPS = 30;

  /* ---------------- viewport state ---------------- */
  let W = 720, H = 1280, u = 1, cw = 720, ch = 1280, DPR = 1;
  const V = MS.V = { get W() { return W; }, get H() { return H; }, get u() { return u; } };

  /* ---------------- assets: manifest by exact key, lazy decode ---------------- */
  const SRC = {}, DEC = {}, PEND = {}, SOFT = {}, SPOT = {};
  function indexAssets() { ((window.__MS_ASSETS || { assets: [] }).assets || []).forEach(a => { SRC[a.name] = a; }); }
  function decode(name) {
    if (DEC[name] || !SRC[name]) return Promise.resolve();
    if (PEND[name]) return PEND[name];
    return PEND[name] = (async () => {
      const img = new Image(); img.src = SRC[name].data;
      try { await img.decode(); DEC[name] = img; } catch (e) { console.warn('decode failed', name); }
      delete PEND[name];
    })();
  }
  const keysOf = i => (MS.scenes[i] && MS.scenes[i].keys) || [];
  let wantSet = new Set();
  function ensureIdx(a, b) {                     // decode scene ± 1 neighbour, release the rest
    const want = new Set(); const lo = Math.max(0, Math.min(a, b < 0 ? a : b) - 1), hi = Math.min(MS.scenes.length - 1, Math.max(a, b) + 1);
    for (let i = lo; i <= hi; i++) keysOf(i).forEach(k => want.add(k));
    wantSet = want;
    for (const k of Object.keys(DEC)) if (!want.has(k)) { delete DEC[k]; delete SOFT[k]; delete SPOT[k]; }
    return Promise.all([...want].map(decode));
  }
  MS.real = name => DEC[name] || null;
  MS.has = name => !!SRC[name];
  MS.img = name => DEC[name] || (MS.ph ? MS.ph(name) : mkc(8, 8));
  MS.eyeImg = MS.img;
  MS.usingPlaceholders = () => {
    const out = [], seen = new Set();
    (MS.scenes || []).forEach(sc => (sc.keys || []).forEach(k => { if (!seen.has(k)) { seen.add(k); if (!SRC[k]) out.push(k); } }));
    return out;
  };

  /* ---------------- drawing helpers ---------------- */
  const filt = (c, s) => { if (MS.hasFilter) c.filter = s || 'none'; };
  MS.filt = filt;
  MS.coverInto = function (c, img, x, y, w, h, zoom, ox, oy) {
    const iw = img.width, ih = img.height, sc = Math.max(w / iw, h / ih) * (zoom || 1), dw = iw * sc, dh = ih * sc;
    c.drawImage(img, x + (w - dw) / 2 + (ox || 0), y + (h - dh) / 2 + (oy || 0), dw, dh);
  };
  /* blurred stand-in: image downscaled by div (bilinear upscale = soft focus, no ctx.filter cost) */
  MS.soft = function (key, div) {
    const img = MS.img(key), id = key + '|' + div + '|' + (DEC[key] ? 1 : 0), hit = SOFT[id]; if (hit) return hit;
    const c = mkc(Math.max(4, Math.round(img.width / div)), Math.max(4, Math.round(img.height / div))), g = c.getContext('2d');
    g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height); return SOFT[id] = c;
  };
  /* parallax plate / layer. o: {z zoom, fx,fy focus 0..1 (0.5 centred), dx,dy px, a alpha, focus 0..1 (0 = soft), div, softA overlay of the soft copy, mode 'width'}
     returns mapping image(0..1)->screen px */
  MS.layer = function (c, key, o) {
    o = o || {}; const img = MS.img(key), iw = img.width, ih = img.height;
    const sc = (o.mode === 'width' ? W / iw : Math.max(W / iw, H / ih)) * (o.z || 1), dw = iw * sc, dh = ih * sc;
    let x = -(dw - W) * (o.fx == null ? .5 : o.fx) + (o.dx || 0), y = -(dh - H) * (o.fy == null ? .5 : o.fy) + (o.dy || 0);
    x = dw >= W ? clamp(x, W - dw, 0) : (W - dw) / 2; y = dh >= H ? clamp(y, H - dh, 0) : y;
    c.save(); const a = o.a == null ? 1 : o.a;
    if (o.focus != null && o.focus < .999) { const sf = MS.soft(key, o.div || 10); c.globalAlpha = a; c.drawImage(sf, x, y, dw, dh); c.globalAlpha = a * sm(o.focus); c.drawImage(img, x, y, dw, dh); }
    else { c.globalAlpha = a; c.drawImage(img, x, y, dw, dh); if (o.softA) { c.globalAlpha = a * o.softA; c.drawImage(MS.soft(key, o.div || 10), x, y, dw, dh); } }
    c.restore();
    return { x: fx => x + fx * dw, y: fy => y + fy * dh, sc, dw, dh, x0: x, y0: y };
  };
  /* sprite. o: {x,y anchor px, w|h px, ax,ay anchor fraction of the image (default .5,1), rot, a, flip, glow} */
  MS.sprite = function (c, key, o) {
    const img = MS.img(key); let w = o.w, h = o.h; if (!w) w = h * img.width / img.height; if (!h) h = w * img.height / img.width;
    const ax = o.ax == null ? .5 : o.ax, ay = o.ay == null ? 1 : o.ay;
    c.save(); c.translate(o.x, o.y); if (o.rot) c.rotate(o.rot); if (o.flip) c.scale(-1, 1); c.globalAlpha = o.a == null ? 1 : o.a;
    c.drawImage(img, -ax * w, -ay * h, w, h); if (o.softA) { c.globalAlpha *= o.softA; c.drawImage(MS.soft(key, o.div || 10), -ax * w, -ay * h, w, h); }
    c.restore(); return { x: o.x - ax * w, y: o.y - ay * h, w, h, px: fx => o.x + (fx - ax) * w, py: fy => o.y + (fy - ay) * h };
  };
  /* brightest pixel cluster of a key matching test(r,g,b)->score; normalised {x,y}; fallback fb */
  MS.spot = function (key, name, test, fb) {
    const id = key + '|' + name + '|' + (DEC[key] ? 1 : 0); if (SPOT[id]) return SPOT[id];
    const img = MS.img(key), w = 64, h = Math.max(8, Math.round(64 * img.height / img.width)), c = mkc(w, h), g = c.getContext('2d');
    g.drawImage(img, 0, 0, w, h); const d = g.getImageData(0, 0, w, h).data; let best = -1, bx = fb.x, by = fb.y;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      let sc = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const k = ((y + j) * w + x + i) * 4; sc += test(d[k], d[k + 1], d[k + 2], d[k + 3]); }
      if (sc > best) { best = sc; bx = (x + .5) / w; by = (y + .5) / h; }
    }
    return SPOT[id] = best > 30 ? { x: bx, y: by } : fb;
  };
  MS.glow = function (c, x, y, r, rgb, a, mode) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(.4, 'rgba(' + rgb + ',' + a * .35 + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
    c.save(); c.globalCompositeOperation = mode || 'lighter'; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.restore();
  };

  /* ---------------- fog / mist ---------------- */
  let FOG = null;
  function fogTile() {
    if (FOG) return FOG; const tw = 1024, th = 400; FOG = mkc(tw, th); const g = FOG.getContext('2d'), r = rng(77);
    for (let i = 0; i < 46; i++) {
      const x = r() * tw, y = th * (.25 + r() * .6), rad = 70 + r() * 150, a = .10 + r() * .16;
      for (const ox of [-tw, 0, tw]) {
        const gr = g.createRadialGradient(x + ox, y, 0, x + ox, y, rad); gr.addColorStop(0, 'rgba(197,208,218,' + a + ')'); gr.addColorStop(1, 'rgba(197,208,218,0)');
        g.save(); g.scale(1, .55); g.translate(0, y * .82); g.fillStyle = gr; g.fillRect(x + ox - rad, y - rad - y, rad * 2, rad * 2); g.restore();
      }
    }
    return FOG;
  }
  /* o: {y (0..1 of H, band centre), h (band height in H), par, vx, alpha} */
  MS.mist = function (c, t, s, o) {
    const f = fogTile(), bh = (o.h || .5) * H, sc = bh / f.height, tw = f.width * sc;
    const off = mod(-(t * (o.vx || 14) * u + s * (o.par || .5) * W * .6), tw);
    c.save(); c.globalAlpha = o.alpha == null ? .6 : o.alpha; const y = (o.y || .8) * H - bh / 2;
    for (let x = -off; x < W; x += tw) c.drawImage(f, x, y, tw + 1, bh);
    c.restore();
  };

  /* ---------------- input state + time-triggered events ---------------- */
  const IN = { held: false, tap: false, pt: null };
  MS.flags = { held: false, wiped: false, tapped: false };
  MS.ptrq = [];                      // fog wipe points (normalised stage coords)
  MS.hold = { k: 0 };                // 0..1 hold progress (P8)
  MS.upHold = () => E.softInOut(MS.hold.k);
  let capSpeed = .8; MS.setCaptureSpeed = v => { capSpeed = Math.max(.001, +v || .8); };
  let T0 = null;
  MS.t0 = () => T0 == null ? 0 : T0;
  /* Scroll-triggered time event. Returns the age in seconds (>=0) since scroll passed sT, or -1 before it.
     live: real time from the moment the trigger was crossed (a jump >.12 VH past it renders landed);
     capture: derived from the scroll distance / capture scroll speed => frame-accurate in recorded video, landed in stills. */
  const TG = {}, TGA = {};
  MS.trig = function (id, sT, s, t, rst) {
    const st = TG[id] || (TG[id] = { t0: null, f: null }); let age;
    if (s < (rst == null ? sT : rst) - .02) st.f = null;
    if (st.f != null) age = t - st.f;
    else if (s < sT) { st.t0 = null; age = -1; }
    else if (CAP) age = (s - sT) / capSpeed;
    else { if (st.t0 == null) st.t0 = (s - sT > .12) ? t - 99 : t; age = t - st.t0; }
    return TGA[id] = age;
  };
  MS.tgAge = id => TGA[id] == null ? -1 : TGA[id];
  MS.force = (id, t) => { const st = TG[id] || (TG[id] = { t0: null, f: null }); if (st.f == null) st.f = t; };
  MS.forced = id => !!(TG[id] && TG[id].f != null);

  /* ---------------- glass fog (P2 interaction): fog fill - written letters - finger wipes; wipes slowly regrow ---------------- */
  const FG = { cv: null, wipe: null, last: null, acc: 0, pt: null };
  /* R {x,y,w,h} px; o {t, dens, text, n (letters, float), size (of w), dx, ty (0..1 of h), over 0..1 (fog regrows over the writing), drip 0..1} */
  MS.glassFog = function (c, R, o) {
    const w = Math.max(16, Math.round(R.w)), h = Math.max(16, Math.round(R.h));
    if (!FG.cv || FG.cv.width !== w || FG.cv.height !== h) { FG.cv = mkc(w, h); FG.wipe = mkc(Math.ceil(w / 3), Math.ceil(h / 3)); FG.pt = null; }
    const g = FG.cv.getContext('2d'), wg = FG.wipe.getContext('2d'), k3 = FG.wipe.width / w, dens = o.dens == null ? .8 : o.dens;
    for (const q of MS.ptrq) {
      if (q.end) { FG.pt = null; continue; }
      const lx = q.nx * W - R.x, ly = q.ny * H - R.y;
      if (lx < -20 || ly < -20 || lx > w + 20 || ly > h + 20) { FG.pt = null; continue; }
      const r = .052 * w * k3; wg.save(); wg.lineCap = 'round'; wg.lineJoin = 'round';
      const a = (q.start || !FG.pt) ? [lx * k3, ly * k3] : FG.pt, b = [lx * k3, ly * k3];
      for (const [col, lw] of [['rgba(0,0,0,.4)', r * 2.7], ['#000', r * 1.7]]) { wg.strokeStyle = col; wg.lineWidth = lw; wg.beginPath(); wg.moveTo(a[0], a[1]); wg.lineTo(b[0] + .01, b[1]); wg.stroke(); }
      wg.restore(); FG.pt = b; MS.flags.wiped = true;
    }
    if (o.t != null && !CAP) {       // regrow: slow, in steps (8-bit alpha safe)
      const dt = clamp(o.t - (FG.last == null ? o.t : FG.last), 0, .2); FG.last = o.t; FG.acc += dt;
      if (FG.acc > .4) { FG.acc = 0; wg.save(); wg.globalCompositeOperation = 'destination-out'; wg.fillStyle = 'rgba(0,0,0,.035)'; wg.fillRect(0, 0, FG.wipe.width, FG.wipe.height); wg.restore(); }
    }
    g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(216,225,233,' + (.9 * dens) + ')'); gr.addColorStop(1, 'rgba(172,189,204,' + (.95 * dens) + ')');
    g.fillStyle = gr; g.fillRect(0, 0, w, h); g.globalAlpha = .55 * dens; g.drawImage(fogTile(), 0, 0, w, h); g.globalAlpha = 1;
    g.globalCompositeOperation = 'destination-out'; g.imageSmoothingQuality = 'high'; g.drawImage(FG.wipe, 0, 0, w, h);
    if (o.text && o.n > 0) {
      const size = (o.size || .12) * w, txt = o.text, nf = Math.floor(o.n), fr = o.n - nf, keep = 1 - clamp(o.over || 0);
      g.font = 'italic 600 ' + size.toFixed(1) + 'px "Cormorant Garamond",Georgia,serif'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.lineCap = 'round';
      const tw = g.measureText(txt).width, x0 = (w - tw) / 2 + (o.dx || 0) * w, y0 = (o.ty == null ? .6 : o.ty) * h;
      const put = (s2, a) => { if (!s2 || a <= .01) return; g.fillStyle = g.strokeStyle = 'rgba(0,0,0,' + a.toFixed(3) + ')'; g.lineWidth = size * .06; g.fillText(s2, x0, y0); g.strokeText(s2, x0, y0); };
      put(txt.slice(0, nf + 1), fr * keep); put(txt.slice(0, nf), keep);
      if (o.n < txt.length && keep > .5) {         // finger smear at the newest letter
        const ex = x0 + g.measureText(txt.slice(0, nf)).width + g.measureText(txt.charAt(nf)).width * fr, ey = y0 - size * .3, rr = size * .36;
        const sg = g.createRadialGradient(ex, ey, 0, ex, ey, rr); sg.addColorStop(0, 'rgba(0,0,0,.85)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = sg; g.fillRect(ex - rr, ey - rr, rr * 2, rr * 2);
      }
      if (o.drip > 0) {        // letters run: drips from the baseline
        const rd = rng(5); g.lineWidth = size * .05; for (let j = 0; j < 7; j++) {
          const dx = x0 + tw * (.06 + j * .14 + rd() * .06), len = o.drip * size * (.9 + rd() * 1.1), dly = rd() * .3, L2 = len * clamp((o.drip - dly) / (1 - dly));
          g.strokeStyle = 'rgba(0,0,0,' + (.7 * keep) + ')'; g.beginPath(); g.moveTo(dx, y0 - size * .05); g.lineTo(dx, y0 - size * .05 + L2); g.stroke();
          g.fillStyle = 'rgba(0,0,0,' + (.8 * keep) + ')'; g.beginPath(); g.arc(dx, y0 - size * .05 + L2, size * .05, 0, TAU); g.fill();
        }
      }
    }
    g.globalCompositeOperation = 'source-over';
    c.save(); c.drawImage(FG.cv, R.x, R.y, w, h); c.restore();
  };

  /* ---------------- eye windows ---------------- */
  function rectPx(w, p, X) {
    const r = w.rect(p, X, X.sc.len), wpx = r.w * W, hpx = wpx / r.ar;
    return { cx: r.cx * W, cy: r.cy * H, w: wpx, h: hpx, rot: (r.rot || 0) * Math.PI / 180 };
  }
  MS.rectPx = rectPx;
  function drawWindow(c, w, R, o, flash, p, t, X) {
    if (o <= .004) return;
    const hh = Math.max(R.h * o, 2 * u);
    c.save(); c.translate(R.cx, R.cy); c.rotate(R.rot);
    c.shadowColor = 'rgba(5,8,12,.7)'; c.shadowBlur = 34 * u; c.shadowOffsetY = 12 * u; c.fillStyle = '#0b1118'; c.fillRect(-R.w / 2, -hh / 2, R.w, hh);
    c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0;
    c.save(); c.beginPath(); c.rect(-R.w / 2, -hh / 2, R.w, hh); c.clip();
    if (w.content) w.content(c, R, p, t, X);
    else { const img = MS.img(w.img(p, t, X)); MS.coverInto(c, img, -R.w / 2, -R.h / 2, R.w, R.h, 1.02 + (w.push || 0) * clamp(p), 0, 0); }
    const gv = c.createLinearGradient(0, -R.h / 2, 0, R.h / 2); gv.addColorStop(0, 'rgba(20,27,38,.38)'); gv.addColorStop(.25, 'rgba(20,27,38,0)'); gv.addColorStop(.75, 'rgba(20,27,38,0)'); gv.addColorStop(1, 'rgba(20,27,38,.42)');
    c.fillStyle = gv; c.fillRect(-R.w / 2, -R.h / 2, R.w, R.h);
    c.globalCompositeOperation = 'soft-light'; c.fillStyle = 'rgba(110,137,163,.32)'; c.fillRect(-R.w / 2, -R.h / 2, R.w, R.h); c.globalCompositeOperation = 'source-over';
    if (flash > 0) { c.fillStyle = 'rgba(238,241,242,' + clamp(flash * 1.1) + ')'; c.fillRect(-R.w / 2, -R.h / 2, R.w, R.h); }
    c.restore();
    c.shadowColor = 'rgba(110,137,163,.75)'; c.shadowBlur = 14 * u; c.strokeStyle = 'rgba(197,208,218,.95)'; c.lineWidth = 2.4 * u; c.strokeRect(-R.w / 2, -hh / 2, R.w, hh);
    c.shadowBlur = 0; c.strokeStyle = 'rgba(61,76,94,.7)'; c.lineWidth = 1 * u; if (hh > 20 * u) c.strokeRect(-R.w / 2 + 6 * u, -hh / 2 + 6 * u, R.w - 12 * u, hh - 12 * u);
    c.restore();
  }
  MS.drawWindow = drawWindow;
  function updWin(w, X, p, t) {
    const st = w._st || (w._st = { on: false, t0: -9, t1: -9, o: 0, flash: 0 });
    const on = !!w.on(p, t, X.ss);
    if (on && !st.on) st.t0 = t; if (!on && st.on) st.t1 = t; st.on = on;
    const pop = on ? eo((t - st.t0) / .12) : 1 - eo((t - st.t1) / .09);
    st.o = pop * (w.o ? w.o(p) : 1); st.flash = on ? clamp(1 - (t - st.t0) / .07) : 0; return st;
  }

  /* ---------------- scenes runtime ---------------- */
  let TOTAL = 0; const TW = .7;           // transition width (VH)
  MS.TW = TW;
  function setup() {
    let s0 = 0;
    MS.scenes.forEach((sc, i) => { sc.i = i; sc.start = s0; s0 += sc.len; sc.end = s0; sc.X = { sc, ss: {} }; });
    TOTAL = s0;
  }
  MS.ix = id => MS.scenes.findIndex(sc => sc.id === id);
  function resetScene(sc) { sc.X.ss = {}; (sc.windows || []).forEach(w => { if (w._st) { w._st.on = false; w._st.t1 = -9; w._st.o = 0; } }); }

  const bufs = []; let main, mainCv, bloomCv, grainCv, vigCv;
  function drawScene(b, sc, s, t) {
    const X = sc.X, c = bufs[b].c, p = (s - sc.start) / sc.len; X.W = W; X.H = H; X.u = u;
    c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; filt(c, 'none'); c.clearRect(0, 0, W, H);
    sc.draw(c, p, t, s, X);
    (sc.windows || []).forEach(w => { const st = updWin(w, X, p, t); if (st.o > .004) drawWindow(c, w, rectPx(w, p, X), st.o, st.flash, p, t, X); });
    if (sc.after) sc.after(c, p, t, s, X);
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; filt(c, 'none');
    return p;
  }

  function select(s) {
    const sc = MS.scenes;
    for (let i = 0; i < sc.length - 1; i++) {
      const e = sc[i].end, a = e - TW / 2, b = e + TW / 2;
      if (s >= a && s <= b) return { a: i, b: i + 1, tt: (s - a) / TW };
    }
    for (let i = 0; i < sc.length; i++) if (s < sc[i].end) return { a: i, b: -1, tt: 0 };
    return { a: sc.length - 1, b: -1, tt: 0 };
  }

  /* ---------------- HANDOFF transitions: ONE object is carried across the cut, as one camera move ---------------- */
  const TR = MS.transitions = {};
  const hsh = (a, b) => { let h = Math.imul(a * 374761393 + b * 668265263, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  let scv = null, tcv2 = null;
  const softOf = (img, div) => { const w = Math.max(4, Math.round(W / (div || 10))), h = Math.max(4, Math.round(H / (div || 10))); if (!scv || scv.width !== w || scv.height !== h) scv = mkc(w, h); const g = scv.getContext('2d'); g.imageSmoothingQuality = 'high'; g.clearRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h); return scv; };
  const tmp2 = () => { if (!tcv2 || tcv2.width !== W || tcv2.height !== H) tcv2 = mkc(W, H); const g = tcv2.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, W, H); return g; };
  /* draw img so that its source point (sx,sy) lands on (dx,dy), scaled z (and rotated r) */
  const zoomDraw = (c, img, sx, sy, z, dx, dy, r, a) => { c.save(); if (a != null) c.globalAlpha = a; c.translate(dx, dy); if (r) c.rotate(r); c.scale(z, z); c.drawImage(img, -sx, -sy); c.restore(); };
  const bead = (c, x, y, rx, ry, src) => MS.bead ? MS.bead(c, x, y, rx, ry, src, 1) : null;

  /* 1->2 drop: one drop falls from the sky toward the lens (accelerating), splashes on the glass; B appears behind the splash, wet, then focuses */
  TR.drop = (c, A, B, tt, t) => {
    const hit = .42, hx = W * .5, hy = H * .46;
    if (tt < hit) {
      const f = tt / hit, z = 1 + .1 * E.gentleIn(f); zoomDraw(c, A, W / 2, H / 2, z, W / 2, H / 2);
      const y = lerp(H * .05, hy, E.accelExit(f)), rr = lerp(2.2 * u, W * .2, E.crashOut(f)), tl = Math.min(y, 40 * u + rr * 5);
      const g = c.createLinearGradient(0, y - tl, 0, y); g.addColorStop(0, 'rgba(214,226,238,0)'); g.addColorStop(1, 'rgba(226,238,250,' + (.75 * (1 - E.crashOut(f))) + ')');
      c.fillStyle = g; c.fillRect(hx - Math.max(1, rr * .22), y - tl, Math.max(2, rr * .44), tl);
      bead(c, hx, y, rr * .8, rr * 1.12, A);
      if (rr < 14 * u) { c.fillStyle = 'rgba(238,246,255,.95)'; c.beginPath(); c.ellipse(hx, y, Math.max(1.4 * u, rr * .8), Math.max(2 * u, rr * 1.12), 0, 0, TAU); c.fill(); }
    } else {
      const f = (tt - hit) / (1 - hit), k = E.whip(f);
      c.drawImage(softOf(B, 9), 0, 0, W, H); c.save(); c.globalAlpha = E.softInOut(f / .75); c.drawImage(B, 0, 0); c.restore();
      c.save(); c.fillStyle = 'rgba(8,14,22,' + (.28 * (1 - E.softInOut(f / .8))) + ')'; c.fillRect(0, 0, W, H); c.restore();
      for (let i = 0; i < 7; i++) {       // runoff streaks of the splash on the glass
        const x = hx + (hsh(i, 3) - .5) * W * .5, L2 = k * H * (.15 + hsh(i, 4) * .35), y0 = hy + (hsh(i, 5) - .5) * H * .1, a = (1 - f) * (.25 + hsh(i, 6) * .25);
        const g = c.createLinearGradient(0, y0, 0, y0 + L2); g.addColorStop(0, 'rgba(226,238,250,' + a + ')'); g.addColorStop(1, 'rgba(226,238,250,0)'); c.fillStyle = g; c.fillRect(x - 1.5 * u, y0, 3 * u, L2);
        c.fillStyle = 'rgba(232,242,252,' + a * 1.3 + ')'; c.beginPath(); c.arc(x, y0 + L2 * .8, (2 + hsh(i, 7) * 3) * u, 0, TAU); c.fill();
      }
      for (let i = 0; i < 30; i++) {       // crown
        const a0 = -Math.PI * (.05 + hsh(i, 1) * .9) , v = (.25 + hsh(i, 2) * .75) * W * .62 * k, gy = k * k * H * .08;
        const x = hx + Math.cos(a0) * v, y = hy + Math.sin(a0) * v * .75 + gy * (1.4 + hsh(i, 9)), r = (1.2 + hsh(i, 8) * 4.2) * u * (1 - .6 * f);
        c.fillStyle = 'rgba(232,242,252,' + (1 - f) * .85 + ')'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
      }
      c.save(); c.strokeStyle = 'rgba(226,238,250,' + (1 - f) * .8 + ')'; c.lineWidth = Math.max(1, 5 * u * (1 - f)); c.beginPath(); c.ellipse(hx, hy, k * W * .6 + 4 * u, k * W * .6 * .3 + 2 * u, 0, 0, TAU); c.stroke(); c.restore();
      MS.glow(c, hx, hy, W * .55, '238,246,255', .9 * (1 - E.whip(f / .3)), 'lighter');
    }
  };

  /* 2->3 cup: dive into the cup, the dark tea becomes a top-down circle, it turns and grows into ONE dark umbrella that carries B */
  const drawTea = (c, x, y, r, asp, a) => {
    c.save(); c.globalAlpha = a == null ? 1 : a; c.translate(x, y); c.scale(1, asp);
    const rg = c.createRadialGradient(-r * .15, -r * .2, r * .05, 0, 0, r); rg.addColorStop(0, '#3b2616'); rg.addColorStop(.7, '#1b120c'); rg.addColorStop(1, '#0d0907');
    c.fillStyle = rg; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
    c.lineWidth = Math.max(1.5, r * .075); c.strokeStyle = 'rgba(226,231,235,.92)'; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke();
    c.lineWidth = Math.max(1, r * .02); c.strokeStyle = 'rgba(255,230,180,.5)'; c.beginPath(); c.arc(0, 0, r * .86, Math.PI * 1.05, Math.PI * 1.6); c.stroke();
    c.restore();
  };
  TR.cup = (c, A, B, tt, t, s, sa) => {
    const cp = sa.X.cup || { x: W * .64, y: H * .72, r: W * .085 }, ctr = { x: W / 2, y: H * .5 }, Zc = (W * .34) / cp.r;
    const f1 = clamp(tt / .5), f2 = clamp((tt - .5) / .5), e1 = E.softLand(f1);
    const z = lerp(1, Zc, e1), C = { x: lerp(cp.x, ctr.x, e1), y: lerp(cp.y, ctr.y, e1) };
    zoomDraw(c, A, cp.x, cp.y, z, C.x, C.y);
    if (tt <= .5) { drawTea(c, C.x, C.y, cp.r * z, lerp(.42, 1, E.softInOut(f1))); return; }
    const R0 = cp.r * Zc, R = lerp(R0, Math.hypot(W, H) * .62, E.gentleIn(f2)), rot = lerp(0, -1.0, E.softLand(f2)), eb = E.softLand(f2);
    c.save(); c.beginPath(); c.arc(ctr.x, ctr.y, R, 0, TAU); c.clip();
    drawTea(c, ctr.x, ctr.y, R * 1.02, 1, 1);
    c.globalAlpha = E.softInOut((f2 - .12) / .5); c.translate(ctr.x, ctr.y); c.rotate(lerp(.6, 0, eb)); c.scale(lerp(1.8, 1, eb), lerp(1.8, 1, eb)); c.drawImage(B, -W / 2, -H / 2); c.restore();
    c.save(); c.translate(ctr.x, ctr.y); c.rotate(rot); c.beginPath(); c.arc(0, 0, R, 0, TAU); c.clip();   // canopy ribs while it is still a single umbrella
    const ra = (1 - E.softInOut((f2 - .1) / .6)) * .75; if (ra > .01) { c.strokeStyle = 'rgba(197,208,218,' + ra + ')'; c.lineWidth = Math.max(1.5, 2.2 * u); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * R, Math.sin(a) * R); c.stroke(); } c.lineWidth = Math.max(1, 1.2 * u); c.beginPath(); c.arc(0, 0, R * .55, 0, TAU); c.stroke(); }
    c.restore();
    c.save(); c.strokeStyle = 'rgba(226,231,235,' + (.9 * (1 - f2)) + ')'; c.lineWidth = Math.max(2, R * .02 * (1 - f2) + 1.5 * u); c.beginPath(); c.arc(ctr.x, ctr.y, R, 0, TAU); c.stroke(); c.restore();
  };

  /* 3->4 yellow: dive onto the yellow hood until the frame is the coat's mustard; the coat slides up (camera tilts down) and the boot of B is below */
  const MUST = '#D6B23E';
  TR.yellow = (c, A, B, tt, t, s, sa, sb) => {
    const hd = sa.X.hood || { x: W * .5, y: H * .46, r: W * .1 }, bt = (sb && sb.X.boot) || { x: W * .5, y: H * .78 }, ctr = { x: W / 2, y: H * .5 };
    if (tt <= .5) {
      const f1 = clamp(tt / .5), Zy = Math.hypot(W, H) * .66 / hd.r, z = Math.exp(Math.log(Zy) * E.gentleIn(f1)), e = E.softLand(f1), C = { x: lerp(hd.x, ctr.x, e), y: lerp(hd.y, ctr.y, e) };
      zoomDraw(c, A, hd.x, hd.y, z, C.x, C.y); const R = hd.r * z;
      c.save(); c.beginPath(); c.arc(C.x, C.y, R, 0, TAU); c.clip();
      const g = c.createRadialGradient(C.x - R * .3, C.y - R * .35, R * .05, C.x, C.y, R); g.addColorStop(0, '#E8CB63'); g.addColorStop(.55, MUST); g.addColorStop(1, '#B58E27'); c.fillStyle = g; c.fillRect(C.x - R, C.y - R, R * 2, R * 2);
      c.strokeStyle = 'rgba(120,90,15,.45)'; c.lineWidth = Math.max(1.5, R * .012); c.beginPath(); c.moveTo(C.x, C.y - R); c.lineTo(C.x, C.y + R); c.stroke();
      c.strokeStyle = 'rgba(255,244,200,.35)'; c.lineWidth = Math.max(2, R * .02); c.beginPath(); c.arc(C.x, C.y, R * .72, Math.PI * 1.1, Math.PI * 1.55); c.stroke(); c.restore();
      return;
    }
    const f2 = clamp((tt - .5) / .5), w = E.whip(f2), zb = lerp(1.5, 1, w);
    zoomDraw(c, B, W / 2, bt.y, zb, W / 2, bt.y + (1 - w) * H * .32);
    const hem = lerp(H * 1.06, -H * .14, E.softLand(f2)), amp = 9 * u;       // the raincoat hem slides up and out
    c.save(); c.beginPath(); c.moveTo(0, -20); c.lineTo(W, -20); c.lineTo(W, hem); for (let x = W; x >= 0; x -= 12 * u) c.lineTo(x, hem + Math.sin(x * .031 + 1) * amp + Math.sin(x * .011) * amp); c.closePath();
    const g = c.createLinearGradient(0, hem - H * .5, 0, hem + amp); g.addColorStop(0, MUST); g.addColorStop(.85, '#CDA735'); g.addColorStop(1, '#B38D26'); c.fillStyle = g; c.fill(); c.clip();
    c.strokeStyle = 'rgba(130,98,18,.28)'; c.lineWidth = 2 * u; for (let i = 0; i < 7; i++) { const x = W * (.08 + i * .14 + hsh(i, 2) * .03); c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + 14 * u, hem * .4, x - 12 * u, hem * .7, x + 6 * u, hem); c.stroke(); }
    c.strokeStyle = 'rgba(255,244,200,.3)'; c.lineWidth = 3 * u; c.beginPath(); c.moveTo(W * .16, 0); c.lineTo(W * .12, hem); c.stroke();
    for (let i = 0; i < 9; i++) { const x = hsh(i, 5) * W, y = hem * (.2 + hsh(i, 6) * .75); c.fillStyle = 'rgba(232,240,248,.55)'; c.beginPath(); c.ellipse(x, y, 3.2 * u, 5 * u, 0, 0, TAU); c.fill(); }
    c.restore();
  };

  /* 4->5 flip: the puddle's reflection of the stop (B, squashed + rippled) widens to the frame, then flips over (scaleY -1 -> 1) into B upright */
  TR.flip = (c, A, B, tt, t, s, sa) => {
    const pz = sa.X.pz || { x0: W * .06, y0: H * .64, x1: W * .94, y1: H * .94 };
    const e = tt < .4 ? E.softLand(tt / .4) : 1, q = clamp((tt - .4) / .45), qq = E.softInOut(q), sy = tt < .4 ? -1 : -Math.cos(Math.PI * qq);
    const R = { x0: lerp(pz.x0, 0, e), y0: lerp(pz.y0, 0, e), x1: lerp(pz.x1, W, e), y1: lerp(pz.y1, H, e) };
    if (tt < .4) c.drawImage(A, 0, 0); else { c.fillStyle = '#0b1118'; c.fillRect(0, 0, W, H); }
    const rw = R.x1 - R.x0, rh = R.y1 - R.y0, g = tmp2();
    g.save(); g.translate(R.x0 + rw / 2, R.y0 + rh / 2); g.scale(rw / W, (rh / H) * (tt < .4 ? -1 : sy)); g.translate(-W / 2, -H / 2); g.drawImage(B, 0, 0); g.restore();
    if (tt >= .4 && Math.abs(sy) < .5) { g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(11,17,24,' + (.5 - Math.abs(sy)) + ')'; g.fillRect(0, 0, W, H); g.restore(); }
    const amp = (tt < .4 ? 11 : lerp(11, 0, E.softLand((tt - .4) / .5))) * u, ph = t * 5;
    c.save(); c.beginPath(); c.rect(R.x0, R.y0, rw, rh); c.clip();
    const S = Math.max(2, Math.round(5 * u)); for (let y = Math.floor(R.y0); y < R.y1; y += S) { const dx = amp * Math.sin(y * .07 / u + ph) * (.6 + .4 * Math.sin(y * .02 + ph * .5)); c.drawImage(tcv2, 0, y, W, S, dx, y, W, S); }
    if (tt < .4) { c.fillStyle = 'rgba(38,52,70,' + (.35 * (1 - e)) + ')'; c.fillRect(R.x0, R.y0, rw, rh); }
    c.restore();
    if (tt < .4) { c.save(); c.strokeStyle = 'rgba(197,208,218,.5)'; c.lineWidth = 2 * u; c.strokeRect(R.x0, R.y0, rw, rh); c.restore(); }
  };

  /* 5->6 drip: ink runs down from the poster's name; behind the head B opens as a widening vertical wedge — the stretched drip becomes the white zebra stripe */
  TR.drip = (c, A, B, tt, t, s, sa) => {
    const np = sa.X.nameP || { x: W * .5, y: H * .55 }, hd = lerp(np.y, H * 1.08, E.gentleIn(clamp(tt / .55))), kk = lerp(.02, 1.1, E.softLand(clamp((tt - .25) / .75)));
    c.drawImage(A, 0, 0);
    const half = y => Math.max(0, (hd - y) * kk) + (y < hd ? 2.5 * u : 0);
    c.save(); c.beginPath(); const N = 36; for (let i = 0; i <= N; i++) { const y = Math.min(hd, i / N * H); c.lineTo(np.x - half(y), y); } for (let i = N; i >= 0; i--) { const y = Math.min(hd, i / N * H); c.lineTo(np.x + half(y), y); } c.closePath(); c.clip();
    c.drawImage(B, 0, 0);
    const sw = lerp(3 * u, W * .12, E.softLand(clamp((tt - .45) / .5))), sa2 = 1 - E.softInOut((tt - .5) / .45); if (sa2 > .01) { const g = c.createLinearGradient(np.x - sw, 0, np.x + sw, 0); g.addColorStop(0, 'rgba(238,241,242,0)'); g.addColorStop(.3, 'rgba(238,241,242,' + sa2 + ')'); g.addColorStop(.7, 'rgba(238,241,242,' + sa2 + ')'); g.addColorStop(1, 'rgba(238,241,242,0)'); c.fillStyle = g; c.fillRect(np.x - sw, 0, sw * 2, hd); }
    c.restore();
    const inkA = 1 - E.softInOut((tt - .5) / .3); if (inkA > .01) {
      const g = c.createLinearGradient(0, np.y, 0, hd); g.addColorStop(0, 'rgba(22,34,66,' + inkA + ')'); g.addColorStop(1, 'rgba(14,22,46,' + inkA + ')');
      c.fillStyle = g; c.fillRect(np.x - 2.2 * u, np.y, 4.4 * u, Math.max(0, hd - np.y)); c.fillStyle = 'rgba(14,22,46,' + inkA + ')'; c.beginPath(); c.ellipse(np.x, hd, 5.4 * u, 8.5 * u, 0, 0, TAU); c.fill();
      c.fillStyle = 'rgba(190,206,235,' + .6 * inkA + ')'; c.beginPath(); c.ellipse(np.x - 1.6 * u, hd - 2.5 * u, 1.5 * u, 3 * u, 0, 0, TAU); c.fill();
    }
  };

  /* 6->7 glare: the headlight's bloom swells to white, then shrinks and travels to the lamp apex of B, where it becomes the bulb and its cone */
  TR.glare = (c, A, B, tt, t, s, sa, sb) => {
    const g0 = sa.X.glare || { x: W * .2, y: H * .66 }, lp = (sb && sb.X.lamp) || { x: W * .6, y: H * .1 }, cut = .45;
    const diag = Math.hypot(W, H);
    if (tt < cut) {
      const f = tt / cut, e = E.gentleIn(f); c.drawImage(A, 0, 0);
      const R = lerp(H * .16, diag * 1.1, e); MS.glow(c, g0.x, g0.y, R, '255,246,224', .55 + .45 * e, 'lighter'); MS.glow(c, g0.x, g0.y, R * .5, '255,255,255', e, 'lighter');
      c.save(); c.globalCompositeOperation = 'lighter'; const st = c.createLinearGradient(0, 0, W, 0); st.addColorStop(0, 'rgba(255,255,255,0)'); st.addColorStop(.5, 'rgba(255,255,255,' + .8 * e + ')'); st.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = st; c.fillRect(0, g0.y - 3 * u * (1 + e * 3), W, 6 * u * (1 + e * 3)); c.restore();
      if (e > .72) { c.fillStyle = 'rgba(255,252,244,' + clamp((e - .72) / .28) + ')'; c.fillRect(0, 0, W, H); }
    } else {
      const f = (tt - cut) / (1 - cut), w = E.whip(f), P = { x: lerp(g0.x, lp.x, E.softLand(f)), y: lerp(g0.y, lp.y, E.softLand(f)) };
      c.drawImage(B, 0, 0);
      const cone = c.createLinearGradient(0, lp.y, 0, H); cone.addColorStop(0, 'rgba(255,236,170,' + (.55 * E.softInOut(f / .7)) + ')'); cone.addColorStop(1, 'rgba(242,194,48,0)');
      c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = cone; c.beginPath(); c.moveTo(lp.x - 8 * u, lp.y); c.lineTo(lp.x + 8 * u, lp.y); c.lineTo(lp.x + W * .55, H); c.lineTo(lp.x - W * .55, H); c.closePath(); c.fill(); c.restore();
      const R = lerp(diag * 1.1, W * .26, w), a = 1 - E.softInOut(f / .85) * .45; MS.glow(c, P.x, P.y, R, '255,246,224', .9 * a, 'lighter'); MS.glow(c, P.x, P.y, R * .45, '255,255,255', .9 * (1 - f * .5), 'lighter');
      const wa = 1 - E.whip(f / .55); if (wa > .01) { c.fillStyle = 'rgba(255,252,244,' + wa + ')'; c.fillRect(0, 0, W, H); }
    }
  };

  /* 7->8 rise: one drop climbs the lamp's cone; the camera follows it up (A slides down, B arrives from the top) until the roof */
  TR.rise = (c, A, B, tt, t, s, sa) => {
    const fg = sa.X.fig || { x: W * .58, y: H * .6 }, k = E.whip(tt), off = k * H, sp = Math.abs(E.whip(Math.min(1, tt + .02)) - E.whip(Math.max(0, tt - .02))) / .04 * H * .012;
    const taps = sp > 6 * u ? [[0, 1], [-1, .35], [1, .3], [-2, .22]] : [[0, 1]];
    for (const [i, a] of taps) { const d = i * Math.min(sp, 46 * u) * .5; c.save(); c.globalAlpha = a; c.drawImage(A, 0, off + d); c.drawImage(B, 0, off - H + d); c.restore(); }
    const dx = lerp(fg.x, W * .5, E.softLand(clamp(tt / .6))), dy = lerp(Math.min(H * .86, fg.y), H * .46, E.softLand(clamp(tt / .6))), tl = lerp(H * .06, H * .42, E.softInOut(clamp(tt / .5)));
    const g = c.createLinearGradient(0, dy, 0, dy + tl); g.addColorStop(0, 'rgba(238,246,255,.9)'); g.addColorStop(1, 'rgba(238,246,255,0)'); c.fillStyle = g; c.fillRect(dx - 2 * u, dy, 4 * u, tl);
    MS.glow(c, dx, dy, W * .09, '255,236,170', .6, 'lighter'); c.fillStyle = 'rgba(244,250,255,.97)'; c.beginPath(); c.ellipse(dx, dy, 4.5 * u, 7.5 * u, 0, 0, TAU); c.fill();
  };

  /* 8->9 eyes: the rising drops shrink and converge into two pupil reflections; B (the pair) pushes in from 0.6 and opens as a slit on the eyes */
  TR.eyes = (c, A, B, tt, t, s, sa) => {
    const cy = H * .47, e = E.softInOut(clamp(tt / .6));
    c.drawImage(A, 0, 0); c.save(); c.fillStyle = 'rgba(8,12,18,' + (.55 * E.softInOut(tt / .7)) + ')'; c.fillRect(0, 0, W, H); c.restore();
    const o = clamp((tt - .22) / .6), eo2 = E.softLand(o), hh = lerp(2 * u, H * .62, eo2), z = lerp(.6, 1, eo2);
    if (o > 0) {
      c.save(); c.beginPath(); c.rect(0, cy - hh, W, hh * 2); c.clip(); zoomDraw(c, B, W / 2, cy, z, W / 2, cy); c.restore();
      const la = clamp(1 - o * 1.4) * .9 + .1; c.save(); c.strokeStyle = 'rgba(197,208,218,' + la + ')'; c.lineWidth = 2 * u; for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(0, cy + sg * hh); c.lineTo(W, cy + sg * hh); c.stroke(); } c.restore();
    }
    for (let i = 0; i < 20; i++) {       // drops: rise out of the rain and settle on the pupils
      const x0 = hsh(i, 1) * W, y0 = (.15 + hsh(i, 2) * .8) * H, tx = (i % 2 ? .73 : .27) * W, ty = cy - 6 * u + (hsh(i, 3) - .5) * 4 * u, k = clamp((tt - hsh(i, 4) * .2) / .6), p = E.softInOut(k);
      const x = lerp(x0, tx, p), y = lerp(y0, ty, p) - Math.sin(k * Math.PI) * H * .05, r = lerp(3.5 + hsh(i, 5) * 3, 1.6, p) * u;
      c.fillStyle = 'rgba(236,244,252,' + (.9 - .3 * p) + ')'; c.beginPath(); c.ellipse(x, y, r * .8, r * 1.2, 0, 0, TAU); c.fill();
    }
  };

  /* 9->10 pupil: camera pulls out of Merey's pupil — the city of B is the reflection inside the iris; scale up until it fills the frame */
  TR.pupil = (c, A, B, tt, t, s, sa) => {
    const pu = sa.pupil || { x: .73, y: .47, r: .03 }, P0 = { x: pu.x * W, y: pu.y * H }, ctr = { x: W / 2, y: H / 2 }, R0 = pu.r * H, Zmax = Math.hypot(W, H) * .62 / R0;
    const e = E.softInOut(tt), z = Math.exp(Math.log(Zmax) * E.gentleIn(tt)), C = { x: lerp(P0.x, ctr.x, e), y: lerp(P0.y, ctr.y, e) };
    c.fillStyle = '#05080c'; c.fillRect(0, 0, W, H);
    c.save(); c.imageSmoothingEnabled = true; zoomDraw(c, A, P0.x, P0.y, z, C.x, C.y); c.restore();
    const R = R0 * z, bs = z / Zmax;
    c.save(); c.beginPath(); c.arc(C.x, C.y, R, 0, TAU); c.clip();
    c.fillStyle = '#0a0f14'; c.fillRect(C.x - R, C.y - R, R * 2, R * 2);
    zoomDraw(c, B, W / 2, H / 2, bs, C.x, C.y);
    const gl = 1 - E.softInOut((tt - .3) / .5); if (gl > .01) { const g = c.createRadialGradient(C.x - R * .25, C.y - R * .3, R * .05, C.x, C.y, R); g.addColorStop(0, 'rgba(255,255,255,' + .35 * gl + ')'); g.addColorStop(.5, 'rgba(120,150,180,' + .1 * gl + ')'); g.addColorStop(1, 'rgba(0,0,0,' + .55 * gl + ')'); c.fillStyle = g; c.fillRect(C.x - R, C.y - R, R * 2, R * 2); }
    c.restore();
  };
  MS.drawTea = drawTea;

  /* ---------------- post ---------------- */
  function buildStatic() {
    vigCv = mkc(W, H); const g = vigCv.getContext('2d'), r = g.createRadialGradient(W / 2, H * .46, Math.min(W, H) * .32, W / 2, H / 2, Math.max(W, H) * .78);
    r.addColorStop(0, 'rgba(8,12,18,0)'); r.addColorStop(1, 'rgba(8,12,18,.62)'); g.fillStyle = r; g.fillRect(0, 0, W, H);
    grainCv = []; const rn = rng(9); for (let k = 0; k < 4; k++) {
      const c = mkc(192, 192), gg = c.getContext('2d'), im = gg.createImageData(192, 192);
      for (let i = 0; i < im.data.length; i += 4) { const v = 118 + rn() * 20 | 0; im.data[i] = im.data[i + 1] = v; im.data[i + 2] = v + 5; im.data[i + 3] = 255; } gg.putImageData(im, 0, 0); grainCv.push(c);
    }
    bloomCv = mkc(Math.ceil(W / 4), Math.ceil(H / 4));
  }
  function post(c, g, t, s) {
    c.save();                                    // cold grade
    c.globalCompositeOperation = 'soft-light';
    const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(110,137,163,' + .42 * g.grade + ')'); gr.addColorStop(1, 'rgba(20,27,38,' + .7 * g.grade + ')');
    c.fillStyle = gr; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = 'color'; c.fillStyle = 'rgba(61,76,94,' + .14 * g.grade + ')'; c.fillRect(0, 0, W, H);
    c.restore();
    if (MS.hasFilter && g.bloom > 0) {
      const b = bloomCv.getContext('2d'); b.save(); b.clearRect(0, 0, bloomCv.width, bloomCv.height); filt(b, 'contrast(1.9) brightness(.72)'); b.drawImage(mainCv, 0, 0, bloomCv.width, bloomCv.height); b.restore();
      c.save(); filt(c, 'blur(' + (7 * u) + 'px)'); c.globalCompositeOperation = 'screen'; c.globalAlpha = g.bloom; c.drawImage(bloomCv, 0, 0, W, H); c.restore();
    }
    c.drawImage(vigCv, 0, 0);
    c.save(); c.globalCompositeOperation = 'overlay'; c.globalAlpha = .15 * g.grain;
    const gcv = grainCv[Math.floor(t * 14) % 4], ox = (Math.floor(t * 31) * 53) % 192, oy = (Math.floor(t * 17) * 29) % 192;
    c.fillStyle = c.createPattern(gcv, 'repeat'); c.translate(-ox, -oy); c.fillRect(ox, oy, W, H); c.restore();
  }
  const GR0 = { grade: 1, bloom: .4, grain: 1 };

  /* ---------------- DOM text: page-space items, time-based entries triggered by scroll, no fade-outs ----------------
     entry (frames @30): whole words; 'rise' = y +0.6em -> 0 softLand 12 f + opacity <=4 f; 'focus' (thoughts) = blur 10px -> 0 softInOut 9 f + opacity <=5 f;
     bubbles: the shape rises (softLand 12 f) then words follow; ONE spring in the episode: the shock bubble (popOver 15 f).
     exit: when the item's window ends (or the camera starts the handoff) it leaves with accelExit (y -0.04H, blur 6px, 13 f; opacity only in the last 6 f). */
  let ui; const ITEMS = [];
  function bubbleSvg(d) {
    const ell = 'M2 32A48 29 0 1 1 98 32A48 29 0 1 1 2 32Z', tail = d.tail || 'br';
    if (d.cls && /voice/.test(d.cls))            // voice from off-screen: square, dashed vertical edges, no tail
      return '<svg class="bg" viewBox="0 0 100 74" preserveAspectRatio="none"><rect x="2" y="2" width="96" height="70" class="fillo"/><line x1="2" y1="2" x2="98" y2="2" class="stk"/><line x1="2" y1="72" x2="98" y2="72" class="stk"/><line x1="2" y1="2" x2="2" y2="72" class="dash"/><line x1="98" y1="2" x2="98" y2="72" class="dash"/></svg>';
    if (d.type === 'thought') return '<svg class="bg" viewBox="0 0 100 64" preserveAspectRatio="none"><path d="' + ell + '" class="fz"/><path d="' + ell + '" class="fill"/></svg>';
    if (d.type === 'shock') {
      let pts = []; for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, r = i % 2 ? 32 : 47; pts.push((50 + Math.cos(a) * r * (i % 2 ? 1.1 : 1.05)).toFixed(1) + ',' + (32 + Math.sin(a) * r * .66).toFixed(1)); }
      return '<svg class="bg" viewBox="0 0 100 64" preserveAspectRatio="none"><polygon points="' + pts.join(' ') + '" class="fill"/></svg>';
    }
    const T = { br: ['70,58 86,70 80,48', ''], bl: ['30,58 14,70 20,48', ''], r: ['97,38 110,44 96,30', ''], l: ['3,38 -10,44 4,30', ''] }[tail]; let t = '';
    if (T) { const pp = T[0].split(' '); t = '<polygon points="' + T[0] + ' ' + (tail[tail.length - 1] === 'r' ? '66,52' : '34,52') + '" class="fillo"/><polyline points="' + pp.join(' ') + '" class="stk"/>'; }
    return '<svg class="bg" viewBox="0 0 100 74" preserveAspectRatio="none"><path d="' + ell + '" class="fill"/>' + t + '</svg>';
  }
  const mkSpan = (cls, txt, tag) => { const e = document.createElement(tag || 'span'); e.className = cls; e.textContent = txt; return e; };
  function wrapLines(text, lc) {
    const out = []; let cur = '';
    text.split(/\s+/).filter(Boolean).forEach(w => { if (cur && (cur + ' ' + w).length > lc) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; });
    if (cur) out.push(cur); return out;
  }
  const GAPS = { hook: [2, 4], cap: [4, 6], thought: [8, 12], bub: [4, 6], sfx: [5, 7], hint: [3, 5] };
  function mkItem(sc, d, idx) {
    const el = document.createElement('div'), T = d.type, cls = d.cls || '', id = sc.id + '_' + idx; el.className = 'it ' + T + (cls ? ' ' + cls : '');
    const shaped = T === 'bub' || T === 'thought' || T === 'shock'; if (shaped) el.innerHTML = bubbleSvg(d);
    const tx = document.createElement('div'); tx.className = 'tx'; el.appendChild(tx);
    const sp = []; let lines = null;
    const mkWords = (host, str) => { const ws = str.split(/\s+/).filter(Boolean); ws.forEach((w, i) => { const e = mkSpan('wd', w); host.appendChild(e); sp.push(e); if (i < ws.length - 1) host.appendChild(document.createTextNode(' ')); }); };
    if (T === 'title' || T === 'end') tx.textContent = d.text;
    else {
      lines = d.lines || ((T === 'bub' || T === 'thought') ? wrapLines(d.text, d.lc || 17) : null);
      if (lines) lines.forEach(l => { const ln = document.createElement('div'); ln.className = 'ln'; tx.appendChild(ln); mkWords(ln, l); }); else mkWords(tx, d.text);
    }
    if (lines) {                                  // default size from the text (override with d.w / d.h)
      const mx = Math.max(...lines.map(l => l.length)), voice = /voice/.test(cls);
      if (!d.w) d.w = Math.max(.3, mx * (voice ? .029 : .0245) + (voice ? .08 : .06));
      if (!d.h) d.h = (voice ? .06 : .07) + lines.length * (voice ? .05 : .062);
    }
    if (T === 'shock') { if (!d.w) d.w = .48; if (!d.h) d.h = .26; }
    let pen = null; if (T === 'end') { pen = document.createElement('i'); pen.className = 'pen'; el.appendChild(pen); }
    // word schedule: speech rhythm, never a constant gap (deterministic jitter inside the grammar range)
    const kind = /big/.test(cls) ? 'hook' : T === 'cap' ? 'cap' : T === 'thought' ? 'thought' : (T === 'bub') ? 'bub' : T === 'sfx' ? 'sfx' : 'hint', r = rng(MS.hash(id)), gr = GAPS[kind], st = [];
    let f0 = T === 'thought' ? 5 : T === 'bub' ? 5 : 0, acc = f0; const accent = kind === 'hook' ? sp.findIndex(e => e.textContent === 'сен') : -1;
    sp.forEach((e, i) => { st.push(acc); let gap = gr[0] + r() * (gr[1] - gr[0]); if (i + 1 === accent) gap *= 1.6; acc += gap; });
    ui.appendChild(el);
    return { el, sc, d, T, id, mech: T === 'thought' ? 'focus' : 'rise', kind, tx, sp, st, pen, accent, fs: 20, endF: (st.length ? st[st.length - 1] : 0) + 30, done: false, spent: false, pop: { sc: 1, op: 0 }, shape: el.querySelector('svg.bg') };
  }
  function layoutItems() {
    ITEMS.forEach(it => {
      const d = it.d; it.el.style.width = (d.w * cw) + 'px'; if (d.h) it.el.style.height = (d.h * cw) + 'px';
      it.el.style.left = (d.x * cw) + 'px'; it.el.style.top = (d.y * ch) + 'px';
      it.fs = parseFloat(getComputedStyle(it.tx).fontSize) || 20; it.done = false;
    });
  }
  const ACC = [242, 194, 48], INK = [238, 241, 242];
  function wordsState(it, f) {
    const sp = it.sp, em = it.fs, big = it.kind === 'hook';
    if (it.done && f >= it.endF) return; it.done = f >= it.endF;
    for (let i = 0; i < sp.length; i++) {
      const wf = f - it.st[i], s = sp[i].style;
      if (wf <= 0) { s.opacity = '0'; s.transform = ''; s.filter = 'none'; continue; }
      const isAcc = i === it.accent;
      if (it.kind === 'sfx') { const e = E.snapSettle(wf / 11), sc = 1 + .25 * (1 - e); s.opacity = clamp(wf / 3).toFixed(3); s.transform = 'scale(' + sc.toFixed(3) + ')'; s.filter = 'none'; continue; }
      if (it.mech === 'focus') {
        const e = E.softInOut(wf / 9); s.opacity = clamp(wf / 5).toFixed(3); s.transform = ''; s.filter = e < 1 ? 'blur(' + (10 * (1 - e) * (cw / 720)).toFixed(1) + 'px)' : 'none'; continue;
      }
      const e = E.softLand(wf / 12), dist = (big ? .5 : .6) * em * (isAcc ? 1.6 : 1), sc = isAcc ? 1 + .25 * (1 - E.softLand(wf / 14)) : 1;
      s.opacity = clamp(wf / (big ? 3 : 4)).toFixed(3); s.transform = 'translateY(' + (dist * (1 - e)).toFixed(1) + 'px)' + (sc !== 1 ? ' scale(' + sc.toFixed(3) + ')' : ''); s.filter = 'none';
      if (isAcc) { const k = E.softInOut(wf / 20); s.color = k < 1 ? 'rgb(' + ACC.map((a, j) => Math.round(lerp(a, INK[j], k))).join(',') + ')' : ''; }
    }
  }
  /* returns false if the item should be hidden */
  function animItem(it, age, t, k, ex) {
    const d = it.d, f = age * FPS, T = it.T, el = it.el;
    if (T === 'title') {
      const r = E.softLand(age / 1.1) * 116 - 8, mk = 'linear-gradient(90deg,#000 ' + (r - 12).toFixed(1) + '%,transparent ' + r.toFixed(1) + '%)'; it.tx.style.webkitMaskImage = mk; it.tx.style.maskImage = mk; return;
    }
    if (T === 'end') {
      const x = clamp((age - .15) / 2.2), kk = lerp(x, sm(x), .35) + Math.sin(x * 38) * .004 * (1 - x);
      it.tx.style.clipPath = 'inset(-25% ' + ((1 - clamp(kk)) * 100).toFixed(2) + '% -25% 0)';
      if (it.pen) { const tx = it.tx, glow = x <= 0 ? 0 : x < 1 ? 1 : Math.max(0, 1 - (age - 2.4) * 1.5); it.pen.style.left = (tx.offsetLeft + clamp(kk) * tx.offsetWidth).toFixed(1) + 'px'; it.pen.style.top = (tx.offsetTop + tx.offsetHeight * (.58 + .1 * Math.sin(x * 25))).toFixed(1) + 'px'; it.pen.style.opacity = glow.toFixed(3); }
      return;
    }
    if (T === 'shock') {      // the ONE spring of the episode
      const e = E.popOver(f / 15), o = clamp(f / 3), dk = Math.exp(-age * 5) * 3 * k;
      it.pop = { sc: .45 + .55 * e, op: o };
      it.tx.style.transform = 'translate(' + (Math.sin(age * 70) * dk).toFixed(2) + 'px,' + (Math.cos(age * 58) * dk * .7).toFixed(2) + 'px)'; return;
    }
    if (it.shape) { const e = E.softLand((f) / 12); it.shape.style.opacity = clamp(f / 4).toFixed(3); it.shape.style.transform = 'translateY(' + ((1 - e) * ch * .035).toFixed(1) + 'px)'; }
    wordsState(it, f);
    if (/shiver/.test(d.cls || '') && f > it.endF - 10) it.tx.style.transform = 'translate(' + (Math.sin(t * 41) * 1.3 * k).toFixed(2) + 'px,' + (Math.sin(t * 37 + 1) * 1.1 * k).toFixed(2) + 'px)';
    if (T === 'hint' && /arrow/.test(d.cls || '')) el.style.setProperty('--bob', (.5 + .5 * Math.sin(t * 4.4)).toFixed(3));
  }
  const hideItem = it => { if (it.el.style.visibility !== 'hidden') { it.el.style.visibility = 'hidden'; it.el.style.opacity = '0'; } it.done = false; };
  function updItems(s, t, sel) {
    const k = cw / 720;
    ITEMS.forEach(it => {
      const sc = it.sc, d = it.d;
      if (sc.i !== sel.a && sc.i !== sel.b) { hideItem(it); return; }
      if (it.spent && d.once) { hideItem(it); return; }
      const p = (s - sc.start) / sc.len, sA = sc.start + (d.a == null ? 0 : d.a) * sc.len, sB = Math.min(sc.start + (d.b == null ? 1 : d.b) * sc.len, sc.end - TW / 2 + .04);
      let age;
      if (d.at != null) age = (t - T0) - d.at;
      else if (d.trigId) age = MS.tgAge(d.trigId) - (d.delay || 0);
      else age = MS.trig(it.id, sA, s, t);
      if (age < 0) { hideItem(it); return; }
      if (d.exitFlag && MS.flags[d.exitFlag]) MS.force(it.id + 'x', t);
      const xa = d.noexit ? -1 : MS.trig(it.id + 'x', sB, s, t, d.exitFlag ? -1e9 : undefined);
      const xf = xa * FPS;
      if (xf >= 13) { it.spent = true; hideItem(it); return; }
      it.spent = false;
      const mid = ((d.a || 0) + (d.b == null ? 1 : d.b)) / 2, dy = (mid - p) * sc.len * (d.par || 0) * .32 * ch, dx = d.parx ? (mid - p) * sc.len * d.parx * cw : 0;
      let sx = 0, sy = 0, ey = 0, op = 1, blur = 0;
      if (d.cls && /voice/.test(d.cls)) { const dk = Math.exp(-age * 2.2) * 2.4 * k + .5 * k; sx = Math.sin(age * 63) * dk; sy = Math.cos(age * 51) * dk * .6; }
      if (xf > 0) { const e = E.accelExit(xf / 13); ey = -(d.par ? .09 : .04) * ch * e; blur = 6 * k * e; op = 1 - clamp((xf - 7) / 6); }
      it.el.style.visibility = 'visible';
      animItem(it, age, t, k, xf);
      const sh = it.T === 'shock', scl = sh ? it.pop.sc : 1; if (sh) op *= it.pop.op;
      it.el.style.opacity = op.toFixed(3);
      it.el.style.filter = blur > .05 ? 'blur(' + blur.toFixed(1) + 'px)' : 'none';
      it.el.style.transform = 'translate(-50%,-50%) translate(' + (dx + sx).toFixed(1) + 'px,' + (dy + sy + ey).toFixed(1) + 'px) rotate(' + (d.rot || 0) + 'deg) scale(' + scl.toFixed(3) + ')';
    });
  }

  /* ---------------- frame ---------------- */
  MS.state = { s: 0 };
  let lastSel = -1, LT = null;
  function updInput(dt, s, t, sel) {
    const scs = MS.scenes, roof = MS.ix('roof'), fin = MS.ix('finale'), a = scs[sel.a], p = (s - a.start) / a.len;
    MS.cur = { a: sel.a, b: sel.b, p, id: a.id };
    const holdOK = sel.a === roof && p > .1 && p < .9;
    if (IN.held && holdOK) { MS.hold.k = clamp(MS.hold.k + dt / .8); MS.flags.held = true; } else MS.hold.k = clamp(MS.hold.k - dt / .5);
    if (IN.tap) { IN.tap = false; if (sel.a === fin && p > .68 && !MS.forced('tap10')) { MS.force('tap10', t); MS.flags.tapped = true; } }
  }
  function frame(s, t) {
    s = clamp(s, 0, TOTAL); MS.state.s = s; if (T0 == null) T0 = t;
    const dt = LT == null ? 0 : clamp(t - LT, 0, .1); LT = t;
    const sel = select(s), scs = MS.scenes;
    if (!CAP && sel.a !== lastSel) { lastSel = sel.a; ensureIdx(sel.a, sel.b); }
    scs.forEach((sc, i) => { if (i !== sel.a && i !== sel.b) { if (sc.X.ss.live) resetScene(sc); } });
    updInput(dt, s, t, sel);
    const sA = scs[sel.a]; sA.X.ss.live = 1;
    const c = main; c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; filt(c, 'none');
    drawScene(0, sA, s, t);
    let g = Object.assign({}, GR0, sA.grade);
    if (sel.b >= 0) {
      const sB = scs[sel.b]; sB.X.ss.live = 1; drawScene(1, sB, s, t);
      TR[sA.tr](c, bufs[0].cv, bufs[1].cv, sel.tt, t, s, sA, sB);
      const gB = Object.assign({}, GR0, sB.grade); for (const k in g) g[k] = lerp(g[k], gB[k], sm(sel.tt));
    } else c.drawImage(bufs[0].cv, 0, 0);
    post(c, g, t, s);
    MS.ptrq.length = 0;
    updItems(s, t, sel);
    return sel;
  }
  /* deterministic capture entry: decode what the frame needs, then render */
  MS.render = async (s, t) => { const sel = select(clamp(s, 0, TOTAL)); await ensureIdx(sel.a, sel.b); frame(s, t); };

  /* ---------------- input: pointer / touch / keyboard (touch: a press that moves >10 px is a scroll, never an action) ---------------- */
  function norm(e) { const r = document.getElementById('stage').getBoundingClientRect(); return { nx: (e.clientX - r.left) / r.width, ny: (e.clientY - r.top) / r.height }; }
  function bindInput() {
    const on = (n, f, o) => window.addEventListener(n, f, o || false);
    on('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      IN.pt = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, touch: e.pointerType !== 'mouse', t0: performance.now() };
      IN.held = true; const n = norm(e); MS.ptrq.push({ nx: n.nx, ny: n.ny, start: true });
    });
    on('pointermove', e => {
      const p = IN.pt; if (!p || e.pointerId !== p.id) return;
      if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 10) { p.moved = true; if (p.touch) { IN.held = false; return; } }
      if (!p.touch) { const n = norm(e); MS.ptrq.push({ nx: n.nx, ny: n.ny }); }
    });
    const up = (e, cancel) => {
      const p = IN.pt; if (!p || (e.pointerId != null && e.pointerId !== p.id)) return;
      if (!cancel && (!p.moved || !p.touch) && performance.now() - p.t0 < 700 && !(p.moved && p.touch)) IN.tap = true;
      IN.held = false; IN.pt = null; MS.ptrq.push({ end: true });
    };
    on('pointerup', e => up(e, false)); on('pointercancel', e => up(e, true));
    on('blur', () => { IN.held = false; IN.pt = null; });
    on('keydown', e => {
      if (e.code !== 'Space' || e.repeat || !MS.cur) return;
      const c = MS.cur, roof = MS.ix('roof'), fin = MS.ix('finale');
      if ((c.a === roof && c.p > .1 && c.p < .9) || (c.a === fin && c.p > .68)) { e.preventDefault(); IN.held = true; IN.tap = c.a === fin; }
    });
    on('keyup', e => { if (e.code === 'Space') IN.held = false; });
  }

  /* ---------------- layout / scroll / loop ---------------- */
  function layout() {
    const vw = innerWidth, vh = innerHeight; cw = Math.min(vw, Math.round(vh * .5625)); ch = vh;
    DPR = CAP ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    let k = 1; const maxw = 960; if (cw * DPR > maxw) k = maxw / (cw * DPR);
    W = Math.round(cw * DPR * k); H = Math.round(ch * DPR * k); u = W / 720;
    const stage = document.getElementById('stage'); stage.style.width = cw + 'px'; stage.style.height = ch + 'px';
    mainCv.width = W; mainCv.height = H; bufs.forEach(b => { b.cv.width = W; b.cv.height = H; });
    tcv2 = null; scv = null; buildStatic();
    document.documentElement.style.setProperty('--u', (cw / 720) + 'px');
    layoutItems();
    const sp = document.getElementById('spacer'); if (sp && !CAP) sp.style.height = ((TOTAL + 1) * vh) + 'px';
  }

  MS.boot = async function () {
    try {
      ui = document.getElementById('ui'); mainCv = document.getElementById('cv'); main = mainCv.getContext('2d');
      MS.hasFilter = 'filter' in main;
      for (let i = 0; i < 2; i++) { const cv = mkc(8, 8); bufs.push({ cv, c: cv.getContext('2d') }); }
      indexAssets(); setup();
      MS.scenes.forEach(sc => (sc.items || []).forEach((d, i) => ITEMS.push(mkItem(sc, d, i))));
      if (document.fonts && document.fonts.ready) { try { await document.fonts.load('italic 600 24px "Cormorant Garamond"', 'Бұл ә ғ қ ң ө ұ ү һ і'); await document.fonts.load('italic 700 24px "Cormorant Garamond"', 'Бұл'); await document.fonts.ready; } catch (e) { } }
      layout(); window.addEventListener('resize', () => { layout(); frame(sd, performance.now() / 1000); });
      await ensureIdx(0, 1);
      window.__ms.total = TOTAL; window.__ms.segments = MS.scenes.map(sc => ({ id: sc.id, start: sc.start, len: sc.len, tr: sc.tr || null }));
      window.__ms.placeholders = MS.usingPlaceholders();
      if (!CAP) bindInput();
      frame(0, CAP ? 0 : performance.now() / 1000);
      document.getElementById('loader').classList.add('done');
      if (!CAP) live();
    } catch (e) { document.body.dataset.err = String(e && e.stack || e); console.error(e); }
  };
  let sd = 0, last = performance.now();
  function live() {
    const tick = now => {
      const dt = Math.min(.1, (now - last) / 1000); last = now;
      const target = scrollY / innerHeight; sd += (target - sd) * (1 - Math.exp(-dt * 7)); if (Math.abs(target - sd) < 1e-4) sd = target;
      try { frame(sd, now / 1000); } catch (e) { document.body.dataset.err = String(e && e.stack || e); }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  window.__ms = { ready: null, total: 0, segments: [], placeholders: [], render: (s, t) => MS.render(s, t), setCaptureSpeed: v => MS.setCaptureSpeed(v), MS, IN };
  window.addEventListener('error', e => { document.body.dataset.err = (e.message || '') + ' @' + (e.filename || '').slice(-30) + ':' + e.lineno; });
  window.addEventListener('unhandledrejection', e => { document.body.dataset.err = 'rej: ' + (e.reason && e.reason.stack || e.reason); });
})();
