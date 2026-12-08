/* Face rig: 3D eyes + lids + brows + nose + ears, decal mouth/blush/sweat/tears, hair, hats, expression presets, blink, talk visemes.
   Head frame: group `head` (rotated by the body rig); the skull sphere (radius R) is centred at y = HC inside it, +z is forward, +x is the character's LEFT.
   Everything is a pure function of (state, t): seeded blinks, no Math.random / Date. */
var FACE = (function () {
  var T = THREE, U = UT, clamp = U.clamp, lerp = U.lerp;
  var R = 0.15, HC = 0.13, ER = 0.04, EYAW = 0.36, EPIT = 0.03, PI = Math.PI;
  var cache = {};
  var G = function (k, fn) { return cache[k] || (cache[k] = fn()); };

  /* ---------- expression state ---------- */
  var DEF = { lidUp: 0.12, lidLow: 0.05, pupil: 0.7, browUp: 0, browIn: 0, browGap: 0, open: 0, smile: 0.12, wide: 1, round: 0, teeth: 0, quiver: 0, sweat: 0, tear: 0, blush: 0, lookX: 0, lookY: 0 };
  var KEYS = Object.keys(DEF);
  var PRE = {
    neutral: {},
    calm: { lidUp: 0.3, lidLow: 0.08, browUp: 0.05, smile: 0.2, pupil: 0.65 },
    bored: { lidUp: 0.5, lidLow: 0.1, browUp: -0.12, smile: -0.12, pupil: 0.6, lookY: -0.08 },
    focused: { lidUp: 0.22, lidLow: 0.15, browUp: -0.22, browIn: -0.55, smile: -0.05, pupil: 0.6 },
    shock: { lidUp: 0, lidLow: 0, pupil: 0.42, browUp: 1, browIn: 0.15, open: 0.55, round: 0.8, smile: 0, wide: 0.85 },
    fear: { lidUp: 0, lidLow: 0, pupil: 0.3, browUp: 0.7, browIn: 1, open: 0.42, smile: -0.5, wide: 1.15, teeth: 0.6, quiver: 0.2, sweat: 1 },
    plead: { lidUp: 0, lidLow: 0.1, pupil: 0.55, browUp: 0.3, browIn: 0.8, open: 0.9, wide: 1.2, teeth: 0.7, smile: -0.25, sweat: 0.6 },
    sad: { lidUp: 0.42, lidLow: 0.05, pupil: 0.85, browUp: -0.05, browIn: 0.9, smile: -0.7, tear: 0.8, quiver: 0.3 },
    worried: { lidUp: 0.05, lidLow: 0.04, pupil: 0.6, browUp: 0.28, browIn: 0.6, open: 0.12, smile: -0.3 },
    angry: { lidUp: 0.15, lidLow: 0.25, pupil: 0.55, browUp: -0.3, browIn: -1, open: 0.3, smile: -0.5, teeth: 0.8, wide: 1.1 },
    happy: { lidUp: 0.3, lidLow: 0.22, pupil: 0.8, browUp: 0.25, open: 0.3, smile: 0.95, teeth: 0.6, blush: 0.5, wide: 1.1 },
    closed: { lidUp: 1, lidLow: 0.2, smile: -0.05, pupil: 0.7 }
  };
  PRE.shout = PRE.plead; PRE.worriedTalk = PRE.worried; PRE['worried-talk'] = PRE.worried;
  var state = function (a, over) {
    var s = {}, i, k; for (i = 0; i < KEYS.length; i++) s[KEYS[i]] = DEF[KEYS[i]];
    var p = typeof a === 'string' ? PRE[a] : a; if (p) for (k in p) if (k in DEF) s[k] = p[k];
    if (over) for (k in over) s[k] = over[k]; return s;
  };
  var mix = function (a, b, k) { a = state(a); b = state(b); var s = {}; for (var i = 0; i < KEYS.length; i++) s[KEYS[i]] = lerp(a[KEYS[i]], b[KEYS[i]], k); return s; };

  /* ---------- talking (procedural visemes from a Kazakh line) ---------- */
  var VOW = { 'а': [0.85, 0, 1], 'ә': [0.8, 0, 1.05], 'я': [0.8, 0.1, 1.05], 'о': [0.55, 0.85, 0.75], 'ө': [0.5, 0.75, 0.8], 'ұ': [0.45, 0.8, 0.78], 'у': [0.35, 0.85, 0.75], 'ү': [0.4, 0.75, 0.82],
    'ю': [0.4, 0.7, 0.85], 'е': [0.55, 0, 1.15], 'э': [0.5, 0, 1.15], 'и': [0.35, 0, 1.2], 'і': [0.3, 0, 1.2], 'ы': [0.4, 0, 1.1], 'ё': [0.5, 0.5, 0.9],
    'a': [0.85, 0, 1], 'e': [0.55, 0, 1.15], 'i': [0.35, 0, 1.2], 'o': [0.55, 0.85, 0.75], 'u': [0.35, 0.85, 0.75] };
  var talkCache = {};
  var parse = function (text, rate, ps) {
    ps = ps || 1; var key = rate + '|' + ps + '|' + text; if (talkCache[key]) return talkCache[key];
    var syl = [], low = text.toLowerCase(), i, c, dur = 1 / rate;
    for (i = 0; i < low.length; i++) {
      c = low[i];
      if (VOW[c]) syl.push({ v: VOW[c], pause: 0 });
      else if (syl.length && /[.!?…]/.test(c)) syl[syl.length - 1].pause = 0.34 * ps;
      else if (syl.length && /[,;:—–]/.test(c)) syl[syl.length - 1].pause = Math.max(syl[syl.length - 1].pause, 0.16 * ps);
      else if (syl.length && c === ' ') syl[syl.length - 1].pause = Math.max(syl[syl.length - 1].pause, 0.03 * ps);
    }
    var tt = 0; for (i = 0; i < syl.length; i++) { syl[i].t0 = tt; syl[i].d = dur * (0.85 + 0.3 * U.hash(i * 3.1 + text.length)); tt += syl[i].d + syl[i].pause; }
    return (talkCache[key] = { syl: syl, total: tt });
  };
  /* returns a copy of face state `st` with the mouth driven by the spoken line `text` starting at time t0 (rate = syllables/s) */
  var talk = function (st, t, text, t0, rate, ps) {
    st = state(st); var P = parse(text, rate || 7.5, ps), u = t - (t0 || 0), o = Object.assign({}, st);
    if (u < 0 || u > P.total) return o;
    var lo = 0, hi = P.syl.length - 1, m;
    while (lo < hi) { m = (lo + hi + 1) >> 1; if (P.syl[m].t0 <= u) lo = m; else hi = m - 1; }
    var s = P.syl[lo], k = (u - s.t0) / s.d; if (k < 0 || k > 1) { o.open = st.open * 0.2; return o; }
    var e = Math.pow(Math.sin(PI * k), 0.75), amp = 0.75 + 0.25 * U.hash(lo * 1.7 + 0.3);
    o.open = clamp(e * s.v[0] * amp * (0.6 + 0.6 * st.open) + st.open * 0.12, 0, 1);
    o.round = clamp(Math.max(st.round, e * s.v[1]), 0, 1); o.wide = st.wide * lerp(1, s.v[2], e); o.smile = st.smile * (1 - 0.4 * e); o.teeth = Math.max(st.teeth, e * s.v[0] * 0.35 * (s.v[1] ? 0 : 1));
    return o;
  };

  /* ---------- geometry helpers ---------- */
  var cap = function (th, seg) { return G('cap' + th + '_' + seg, function () { var g = new T.SphereGeometry(1, seg, Math.max(6, seg >> 1), 0, PI * 2, 0, th); g.rotateX(PI / 2); return g; }); };
  var hemi = function (up, seg) { return G('hemi' + up + seg, function () { return new T.SphereGeometry(1, seg, seg >> 1, 0, PI * 2, up ? 0 : PI / 2, PI / 2); }); };
  var lashArc = function (seg) { return G('lash' + seg, function () { var g = new T.TorusGeometry(1, 0.1, 6, seg, PI); g.rotateX(PI / 2); return g; }); };
  var patch = function (yaw, p0, p1, seg) { return G('patch' + [yaw, p0, p1, seg], function () { return new T.SphereGeometry(R * 1.004, seg, seg, PI / 2 - yaw, 2 * yaw, PI / 2 - p0, p0 - p1); }); };
  var browGeo = function (s, L, th, arch) {
    return G('brow' + [s, L, th, arch], function () {
      var N = 14, S = 8, pos = [], idx = [], i, j;
      for (i = 0; i <= N; i++) {
        var u2 = i / N, x2 = (u2 - 0.5) * L, y2 = arch * (1 - Math.pow(2 * u2 - 1, 2)), slope = -arch * 4 * (2 * u2 - 1) / L, ln = Math.hypot(1, slope), nx2 = -slope / ln, ny2 = 1 / ln;
        var w2 = th * (0.55 + 0.45 * Math.pow(Math.sin(PI * (0.06 + 0.88 * (1 - u2))), 0.6));
        for (j = 0; j < S; j++) { var a2 = j / S * PI * 2, cc = Math.cos(a2) * w2, ss = Math.sin(a2) * w2 * 0.8; pos.push(s * (x2 + nx2 * cc), y2 + ny2 * cc, ss); }
      }
      for (i = 0; i < N; i++) for (j = 0; j < S; j++) {
        var a1 = i * S + j, b1 = i * S + (j + 1) % S, c1 = (i + 1) * S + j, d1 = (i + 1) * S + (j + 1) % S;
        if (s > 0) idx.push(a1, b1, c1, b1, d1, c1); else idx.push(a1, c1, b1, b1, c1, d1);
      }
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
    });
  };
  var EMPTY = null;
  var mesh = function (geo, mat, parent, x, y, z, sx, sy, sz) {
    var m = new T.Mesh(geo || (EMPTY || (EMPTY = new T.BufferGeometry())), mat); m.position.set(x || 0, y || 0, z || 0); if (sx !== undefined) m.scale.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz); if (parent) parent.add(m); return m;
  };
  /* group on the skull surface at (yaw, pitch); children sit at z = radius along the outward normal */
  var mount = function (parent, yaw, pitch, rad) {
    var g = new T.Group(); g.rotation.order = 'YXZ'; g.position.y = HC; g.rotation.set(-pitch, yaw, 0); parent.add(g);
    var at = new T.Group(); at.position.z = rad; g.add(at); g.at = at; return g;
  };
  var polish = function (m, f) { m.polygonOffset = true; m.polygonOffsetFactor = f; m.polygonOffsetUnits = f; return m; };

  /* ---------- decal textures ---------- */
  var MW = 512, MH = 384, MP0 = -0.2, MYAW = 0.5, MSCALE = 512, MCY = 128;          /* mouth patch: yaw +-0.5 rad, pitch -0.2..-0.95 */
  var EW = 512, EH = 342, EYAWR = 0.9, EP0 = 0.6, ESC = 284;                          /* extras patch: yaw +-0.9, pitch +0.6..-0.6 */
  var drawMouth = function (x, q, lip) {
    x.clearRect(0, 0, MW, MH);
    var cx = MW / 2, hw = 100 * q.wide * (1 - 0.48 * q.round), H = q.open * 130 * (1 + 0.45 * q.round), cy = MCY, sm = q.smile;
    var yc = cy - sm * hw * 0.34, yL = yc + q.qa * 5, yR = yc + q.qb * 5, xl = cx - hw, xr = cx + hw;
    x.lineCap = 'round'; x.lineJoin = 'round';
    var lipD = shade(lip, -0.35), lipL = shade(lip, 0.12);
    if (H < 3.5) {                                           /* closed mouth: a lip line + soft lower lip */
      var mid = cy + sm * hw * 0.14 + 4 * (1 - Math.abs(sm)), ctl = 2 * mid - (yL + yR) / 2;
      x.strokeStyle = rgba(lipL, 0.5); x.lineWidth = 24; x.beginPath(); x.moveTo(xl + 14, yL + 9); x.quadraticCurveTo(cx, ctl + 17 + Math.max(0, sm) * 5, xr - 14, yR + 9); x.stroke();
      x.strokeStyle = shade(lip, -0.2); x.lineWidth = 22; x.beginPath(); x.moveTo(xl, yL); x.quadraticCurveTo(cx, ctl, xr, yR); x.stroke(); x.strokeStyle = lipD; x.lineWidth = 10; x.stroke();
      if (sm > 0.35) { x.lineWidth = 4; x.strokeStyle = rgba(lipD, 0.6); x.beginPath(); x.arc(xl - 4, yL - 6, 9, 0.4, 1.9); x.stroke(); x.beginPath(); x.arc(xr + 4, yR - 6, 9, PI - 1.9, PI - 0.4); x.stroke(); }
      return;
    }
    var mT = cy - H * 0.36 + sm * hw * 0.1, mB = cy + H * 0.64 + sm * hw * 0.14, kx = lerp(0.52, 1, q.round), ya = (yL + yR) / 2;
    var y1T = (mT - 0.25 * ya) / 0.75, y1B = (mB - 0.25 * ya) / 0.75;
    var path = function () { x.beginPath(); x.moveTo(xl, yL); x.bezierCurveTo(cx - hw * kx, y1T, cx + hw * kx, y1T, xr, yR); x.bezierCurveTo(cx + hw * kx, y1B, cx - hw * kx, y1B, xl, yL); x.closePath(); };
    path(); var gr = x.createLinearGradient(0, mT, 0, mB); gr.addColorStop(0, '#2a0709'); gr.addColorStop(1, '#52141a'); x.fillStyle = gr; x.fill();
    x.save(); path(); x.clip();
    if (q.open > 0.55 || q.round > 0.5) { x.fillStyle = '#c85563'; x.beginPath(); x.ellipse(cx, mB - H * 0.14, hw * 0.55 * (1 - 0.3 * q.round), H * 0.3, 0, 0, PI * 2); x.fill(); x.fillStyle = 'rgba(255,170,170,.35)'; x.beginPath(); x.ellipse(cx, mB - H * 0.24, hw * 0.3, H * 0.09, 0, 0, PI * 2); x.fill(); }
    if (q.teeth > 0.02) {
      var th = Math.min(H * 0.5, 36) * q.teeth + 2; x.fillStyle = '#fbf6ec'; x.fillRect(xl, mT - 16, 2 * hw, 16 + (y1T - mT) * 0.2 + th * 1.05);
      x.fillStyle = 'rgba(120,70,60,.18)'; x.fillRect(xl, mT + th * 0.95, 2 * hw, 4);
      if (q.teeth > 0.75 && H > 40) { x.fillStyle = '#fbf6ec'; var tb = Math.min(H * 0.25, 22); x.fillRect(xl, mB - tb * 0.9 - (mB - y1B) * 0.2, 2 * hw, tb * 1.4); }
    }
    x.restore();
    x.strokeStyle = lip; x.lineWidth = 9; x.beginPath(); x.moveTo(xl, yL); x.bezierCurveTo(cx - hw * kx, y1T, cx + hw * kx, y1T, xr, yR); x.stroke();
    x.strokeStyle = lipL; x.lineWidth = 12; x.beginPath(); x.moveTo(xl + 6, yL + 2); x.bezierCurveTo(cx - hw * kx, y1B + 2, cx + hw * kx, y1B + 2, xr - 6, yR + 2); x.stroke();
    x.strokeStyle = lipD; x.lineWidth = 3; x.beginPath(); x.moveTo(xl, yL); x.bezierCurveTo(cx - hw * kx, y1T, cx + hw * kx, y1T, xr, yR); x.stroke();
  };
  var drop = function (x, px, py, r, a) {
    x.save(); x.globalAlpha = a; x.beginPath(); x.moveTo(px, py - r * 2.1); x.bezierCurveTo(px + r * 0.5, py - r * 0.9, px + r, py - r * 0.4, px + r, py + r * 0.1); x.arc(px, py + r * 0.1, r, 0, PI); x.bezierCurveTo(px - r, py - r * 0.4, px - r * 0.5, py - r * 0.9, px, py - r * 2.1); x.closePath();
    var g = x.createLinearGradient(px - r, py - r, px + r, py + r); g.addColorStop(0, 'rgba(225,245,255,.92)'); g.addColorStop(1, 'rgba(150,200,235,.85)'); x.fillStyle = g; x.fill();
    x.lineWidth = 2; x.strokeStyle = 'rgba(80,130,180,.55)'; x.stroke(); x.fillStyle = 'rgba(255,255,255,.95)'; x.beginPath(); x.ellipse(px - r * 0.35, py - r * 0.1, r * 0.2, r * 0.38, 0.3, 0, PI * 2); x.fill(); x.restore();
  };
  var drawExtras = function (x, q, ph) {
    x.clearRect(0, 0, EW, EH); var px = function (yaw) { return EW / 2 + yaw * ESC; }, py = function (p) { return (EP0 - p) * ESC; }, s, g;
    if (q.blush > 0.02) for (s = -1; s <= 1; s += 2) {
      var bx = px(s * 0.5), by = py(-0.26); g = x.createRadialGradient(bx, by, 0, bx, by, 52); g.addColorStop(0, 'rgba(235,90,95,' + (0.5 * q.blush).toFixed(3) + ')'); g.addColorStop(1, 'rgba(235,90,95,0)'); x.fillStyle = g; x.fillRect(bx - 56, by - 56, 112, 112);
    }
    if (q.sweat > 0.02) {
      var a = Math.min(1, q.sweat * 1.4), r = 7 + 5 * q.sweat;
      drop(x, px(-0.74), py(0.3 - 0.45 * ph), r, a); drop(x, px(0.8), py(0.38 - 0.5 * ((ph + 0.45) % 1)), r * 0.85, a * 0.9); if (q.sweat > 0.5) drop(x, px(-0.12), py(0.57 - 0.12 * ph), r * 0.6, a * 0.8);
    }
    if (q.tear > 0.02) for (s = -1; s <= 1; s += 2) {
      var tx = px(s * 0.4), ty0 = py(-0.2); g = x.createLinearGradient(0, ty0, 0, ty0 + 60); g.addColorStop(0, 'rgba(200,235,255,' + (0.4 * q.tear).toFixed(3) + ')'); g.addColorStop(1, 'rgba(200,235,255,0)');
      x.fillStyle = g; x.fillRect(tx - 5, ty0, 10, 60); x.fillStyle = 'rgba(210,240,255,' + (0.5 * q.tear).toFixed(3) + ')'; x.beginPath(); x.ellipse(tx - s * 6, ty0 - 2, 26, 4, 0, 0, PI * 2); x.fill();
      drop(x, tx, ty0 + 20 + 40 * ((ph * 1.3 + (s > 0 ? 0.3 : 0)) % 1), 7, q.tear);
    }
  };
  var shade = function (hex, k) { var c = new T.Color(hex), w = k < 0 ? 0 : 1, a = Math.abs(k); return '#' + new T.Color().setRGB(lerp(c.r, w, a), lerp(c.g, w, a), lerp(c.b, w, a)).getHexString(); };
  var rgba = function (hex, a) { var c = new T.Color(hex); return 'rgba(' + Math.round(c.r * 255) + ',' + Math.round(c.g * 255) + ',' + Math.round(c.b * 255) + ',' + a + ')'; };

  /* ---------- build ---------- */
  /* o: { head, mk, bas, skin, iris, brow, lip, hair, hairCol, hat, lashes, lod, seed } */
  var build = function (f, o) {
    var head = o.head, mk = o.mk, bas = o.bas, seg = 24, F = { lod: [], eyes: [], brows: [], seed: f.seed, key: '', exKey: '', st: state('neutral') };
    f.face = F; F.lipCol = o.lip || '#b4565a';
    var mSkin = f.mats[0];
    var addLod = function (m, loG, hiG) { F.lod.push({ m: m, lo: loG, hi: hiG }); m.geometry = loG; return m; };
    var sphLod = function (m, r, lo, hi) { return addLod(m, G('s' + r + '_' + lo, function () { return new T.SphereGeometry(r, lo, lo >> 1); }), G('s' + r + '_' + hi, function () { return new T.SphereGeometry(r, hi, hi * 2 / 3 | 0); })); };
    /* skull */
    F.skull = sphLod(mesh(null, mSkin, head, 0, HC, 0), R, 24, 56);
    /* eyes */
    var mScl = mk('#fbf9f4', 0.6, 0.55), mIris = mk(o.iris || '#4a2c1a', 0.9, 0.35), mIris2 = mk('#' + new T.Color(o.iris || '#4a2c1a').lerp(new T.Color('#e0a04a'), 0.5).getHexString(), 0.9, 0.45), mPup = mk('#050403', 0.3, 0), mLash = mk('#1d1210', 0.6, 0.15), mCatch = bas('#ffffff');
    
    var mLid = mk(o.skin, 0.7, 0.36);
    var mBrow = mk(o.brow || o.hairCol || '#2a1a12', 0.6, 0.15); F.mBrow = mBrow;
    [1, -1].forEach(function (s) {
      var mt = mount(head, s * EYAW, EPIT, R - 0.026), at = mt.at, e = { s: s };
      e.scl = addLod(mesh(null, mScl, at, 0, 0, 0, ER), G('cp_scl_lo', function () { return new T.SphereGeometry(1, 20, 14); }), G('cp_scl_hi', function () { return new T.SphereGeometry(1, 40, 28); }));
      e.eye = new T.Group(); at.add(e.eye);
      var ir = mesh(cap(0.6, 28), mIris, e.eye, 0, 0, 0, ER * 1.007), ir2 = mesh(cap(0.46, 28), mIris2, e.eye, 0, 0, 0, ER * 1.013); e.pup = mesh(cap(0.42, 28), mPup, e.eye, 0, 0, 0, ER * 1.019);
      /* catch-lights stay put on the cornea (upper-left, viewer's view) */
      var cl = mesh(cap(0.2, 14), mCatch, at, 0, 0, 0, ER * 1.045); cl.rotation.order = 'YXZ'; cl.rotation.set(-0.3, -0.3, 0);
      var cl2 = mesh(cap(0.1, 10), mCatch, at, 0, 0, 0, ER * 1.045); cl2.rotation.order = 'YXZ'; cl2.rotation.set(0.28, 0.22, 0);
      /* lids */
      e.lidU = new T.Group(); at.add(e.lidU); e.lidL = new T.Group(); at.add(e.lidL);
      addLod(mesh(null, mSkin, e.lidU, 0, 0, 0, ER * 1.05), hemi(1, 20), hemi(1, 40)); addLod(mesh(null, mLid, e.lidL, 0, 0, 0, ER * 1.035), hemi(0, 20), hemi(0, 40));
      mesh(lashArc(24), mLash, e.lidU, 0, 0, 0, ER * 1.05);
      if (o.lashes) { var fl = mesh(G('flick', function () { return new T.CapsuleGeometry(0.0028, 0.011, 3, 6); }), mLash, e.lidU, s * ER * 1.12, 0.004, 0.0, 1); fl.rotation.z = -s * 1.0; fl.position.x += s * 0.004; var fl2 = mesh(G('flick', function () { return new T.CapsuleGeometry(0.0028, 0.011, 3, 6); }), mLash, e.lidU, s * ER * 1.08, 0.012, 0.012, 1); fl2.rotation.z = -s * 0.5; fl2.rotation.x = -0.4; }
      F.eyes.push(e);
    });
    /* brows */
    [1, -1].forEach(function (s) {
      var g = new T.Group(); g.rotation.order = 'YXZ'; g.position.y = HC; head.add(g); var at = new T.Group(); at.position.z = R + 0.0035; g.add(at);
      var bm = mesh(browGeo(s, o.browLen || 0.066, o.browTh || 0.0066, o.browArch === undefined ? 0.005 : o.browArch), mBrow, at, 0, 0, 0, 1); F.brows.push({ s: s, g: g, at: at });
    });
    /* nose + ears */
    var mNose = mk(shade(o.skin, -0.1), 0.8, 0.12), mEar = mSkin;
    var np = mount(head, 0, -0.2, R + 0.0); mesh(G('nose', function () { return new T.SphereGeometry(0.0125, 14, 10); }), mNose, np.at, 0, 0.001, 0.002, 1, 1.1, 1.25);
    [1, -1].forEach(function (s) { var em = mesh(G('ear', function () { return new T.SphereGeometry(0.032, 14, 10); }), mEar, head, s * R * 0.975, HC - 0.006, -0.008, 0.38, 1.0, 0.78); em.rotation.y = s * 0.12;
      mesh(G('earin', function () { return new T.SphereGeometry(0.019, 10, 8); }), mNose, head, s * R * 1.0, HC - 0.008, -0.004, 0.3, 1.0, 0.7); });
    /* decals */
    var cm = document.createElement('canvas'); cm.width = MW; cm.height = MH; F.mc = cm; F.mx = cm.getContext('2d'); F.mt = new T.CanvasTexture(cm); F.mt.colorSpace = T.SRGBColorSpace;
    F.mmat = polish(new T.MeshBasicMaterial({ map: F.mt, transparent: true, depthWrite: false }), -4); f.tonables.push({ m: F.mmat, c: new T.Color(1, 1, 1) });
    mesh(patch(MYAW, MP0, MP0 - MH / MSCALE, 24), F.mmat, head, 0, HC, 0, 1).renderOrder = 2;
    var ce = document.createElement('canvas'); ce.width = EW; ce.height = EH; F.ec = ce; F.ex = ce.getContext('2d'); F.et = new T.CanvasTexture(ce); F.et.colorSpace = T.SRGBColorSpace;
    F.emat = polish(new T.MeshBasicMaterial({ map: F.et, transparent: true, depthWrite: false }), -3); f.tonables.push({ m: F.emat, c: new T.Color(1, 1, 1) });
    mesh(patch(EYAWR, EP0, EP0 - EH / ESC, 28), F.emat, head, 0, HC, 0, 1).renderOrder = 1;
    /* hair + hat */
    var hm = mk(o.hairCol || '#17110e', 0.7, 0.12); F.mHair = hm;
    if (o.hair && o.hair !== 'none') hair(F, head, o.hair, hm, o);
    if (o.hat === 'police') policeCap(f, head, mk, bas, o); else if (o.hat === 'flat') flatCap(f, head, mk, o);
    F.blinkT = []; var tt = 0.3 + 2.2 * U.hash(f.seed * 7.7), k = 0; while (tt < 220) { F.blinkT.push(tt); if (U.hash(f.seed * 3.3 + k * 1.9) > 0.78) F.blinkT.push(tt + 0.3); tt += 2.6 + 2.6 * U.hash(f.seed * 1.37 + k * 5.1); k++; }
    F.setLOD = function (hi) { for (var i = 0; i < F.lod.length; i++) F.lod[i].m.geometry = hi ? F.lod[i].hi : F.lod[i].lo; };
    F.setLOD(o.lod === 'hi'); apply(f, F.st, 0);
    return F;
  };

  /* hair cap: sphere segment (slightly larger than the skull) bounded by a per-direction hairline pitch hl(|yaw|), edge sinks into the skin */
  var HL = {
    short: [[0, 0.88], [0.7, 0.7], [1.1, 0.34], [1.5, 0.3], [1.95, 0.02], [3.14, -0.72]],
    long: [[0, 0.88], [0.7, 0.72], [1.1, 0.4], [1.4, 0.1], [1.8, -0.5], [3.14, -1.0]],
    ponytail: [[0, 0.95], [0.7, 0.8], [1.1, 0.4], [1.5, 0.3], [1.95, 0.05], [3.14, -0.6]],
    grey: [[0, 1.35], [0.8, 0.7], [1.2, 0.3], [1.5, 0.15], [1.95, -0.1], [3.14, -0.65]]
  };
  var hairlineAt = function (keys, a) { for (var i = 0; i < keys.length - 1; i++) if (a <= keys[i + 1][0]) { var k = (a - keys[i][0]) / (keys[i + 1][0] - keys[i][0]); k = k * k * (3 - 2 * k); return lerp(keys[i][1], keys[i + 1][1], k); } return keys[keys.length - 1][1]; };
  var hairCap = function (style, thick) {
    return G('haircap' + style + thick, function () {
      var NY = 64, NP = 16, pos = [], idx = [], i, j, keys = HL[style] || HL.short;
      for (j = 0; j < NP; j++) for (i = 0; i < NY; i++) {
        var yaw = i / NY * PI * 2 - PI, hl = hairlineAt(keys, Math.abs(yaw)), t = j / NP, p = hl + (PI / 2 - hl) * t, e = Math.min(1, t * 5); e = e * e * (3 - 2 * e);
        var rr = R * (1.012 + (thick - 1.012) * e), cp = Math.cos(p);
        pos.push(Math.sin(yaw) * cp * rr, Math.sin(p) * rr, Math.cos(yaw) * cp * rr);
      }
      pos.push(0, R * thick, 0); var pole = NY * NP;
      for (j = 0; j < NP - 1; j++) for (i = 0; i < NY; i++) { var a = j * NY + i, b = j * NY + (i + 1) % NY, c = (j + 1) * NY + i, d = (j + 1) * NY + (i + 1) % NY; idx.push(a, b, c, b, d, c); }
      for (i = 0; i < NY; i++) idx.push((NP - 1) * NY + i, (NP - 1) * NY + (i + 1) % NY, pole);
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
    });
  };
  var hair = function (F, head, style, hm, o) {
    mesh(hairCap(style, style === 'long' ? 1.07 : 1.055), hm, head, 0, HC, 0, 1);
    if (style === 'grey') { [1, -1].forEach(function (s) { mesh(G('gside', function () { return new T.SphereGeometry(0.036, 12, 10); }), hm, head, s * 0.128, HC - 0.012, -0.045, 0.7, 1.3, 1.5); }); return; }
    var n = style === 'long' ? 6 : 5;
    for (var i = 0; i < n; i++) {
      var k = i / (n - 1) * 2 - 1, mt = mount(head, k * 0.5, 0.86 - Math.abs(k) * 0.16, R * 1.03);
      var tf = mesh(G('tuft', function () { return new T.SphereGeometry(0.034, 14, 10); }), hm, mt.at, 0, -0.006, 0, 1.0, 1.15, 0.7); tf.rotation.z = -k * 0.3;
    }
    if (style === 'long') {
      mesh(G('hback', function () { return new T.CapsuleGeometry(0.095, 0.34, 6, 14); }), hm, head, 0, HC - 0.17, -0.07, 1, 1, 0.62);
      [1, -1].forEach(function (s) { var sl = mesh(G('hside', function () { return new T.CapsuleGeometry(0.03, 0.2, 4, 10); }), hm, head, s * 0.138, HC - 0.07, -0.01, 0.8, 1, 1.1); sl.rotation.z = s * 0.06; });
    } else if (style === 'ponytail') {
      var pt = mesh(G('pony', function () { return new T.CapsuleGeometry(0.03, 0.17, 4, 10); }), hm, head, 0, HC - 0.05, -0.18, 1, 1, 1); pt.rotation.x = -0.4;
      mesh(G('bun', function () { return new T.SphereGeometry(0.045, 14, 10); }), hm, head, 0, HC + 0.03, -0.158, 1, 1, 1);
    }
  };
  var policeCap = function (f, head, mk, bas, o) {
    var navy = mk(o.capCol || '#1c2c58', 0.7, 0.2), band = mk('#4a86d6', 0.5, 0.35), blk = mk('#0d0f14', 0.35, 0.1), gold = mk('#e8c04a', 0.3, 0.4), red = mk('#d33a2c', 0.5, 0.3);
    var g = new T.Group(); g.position.set(0, HC, -0.004); g.rotation.x = -0.05; head.add(g);
    mesh(G('capband', function () { return new T.CylinderGeometry(0.152, 0.131, 0.05, 36); }), band, g, 0, 0.11, 0, 1);
    mesh(G('capcrown', function () { return new T.CylinderGeometry(0.17, 0.152, 0.04, 36); }), navy, g, 0, 0.155, 0, 1);
    mesh(G('captop', function () { return new T.CylinderGeometry(0.172, 0.172, 0.006, 36); }), blk, g, 0, 0.176, 0, 1);
    var vis = mesh(G('capvis', function () { return new T.CylinderGeometry(0.168, 0.168, 0.008, 28, 1, false, -PI * 0.42, PI * 0.84); }), blk, g, 0, 0.088, 0.05, 1); vis.rotation.x = 0.16;
    var bd = mesh(G('badge', function () { return new T.CylinderGeometry(0.016, 0.016, 0.006, 16); }), gold, g, 0, 0.11, 0.146, 1); bd.rotation.x = PI / 2 - 0.12;
    var bd2 = mesh(G('badge2', function () { return new T.CylinderGeometry(0.008, 0.008, 0.008, 12); }), red, g, 0, 0.11, 0.1495, 1); bd2.rotation.x = PI / 2 - 0.12;
  };
  var flatCap = function (f, head, mk, o) {
    var m = mk(o.capCol || '#58606a', 0.9, 0.18), g = new T.Group(); g.position.set(0, HC + 0.075, 0.005); g.rotation.x = 0.1; head.add(g);
    mesh(G('flatdome', function () { return new T.SphereGeometry(1, 28, 14, 0, PI * 2, 0, PI / 2); }), m, g, 0, 0, 0, 0.162, 0.1, 0.17);
    var br = mesh(G('flatbrim', function () { return new T.CylinderGeometry(0.1, 0.1, 0.01, 22, 1, false, -PI * 0.45, PI * 0.9); }), m, g, 0, -0.004, 0.07, 1); br.rotation.x = 0.28; br.scale.set(1.1, 1, 0.9);
  };

  /* ---------- per-frame application ---------- */
  var blink = function (F, t) {
    var a = F.blinkT, lo = 0, hi = a.length - 1, m; if (!a.length || t < a[0]) return 0;
    while (lo < hi) { m = (lo + hi + 1) >> 1; if (a[m] <= t) lo = m; else hi = m - 1; }
    var u = (t - a[lo]) / 0.15; if (u >= 1) return 0; return u < 0.38 ? Math.pow(u / 0.38, 1.4) : Math.pow(1 - (u - 0.38) / 0.62, 1.8);
  };
  var apply = function (f, st, t) {
    var F = f.face; if (!F) return; st = st || F.st; F.st = st; t = t || 0;
    var bl = st.noBlink ? 0 : blink(F, t), lu = clamp(st.lidUp + (1 - st.lidUp) * bl, 0, 1), ll = clamp(st.lidLow + bl * 0.25, 0, 0.6), i;
    var eU = 1.05 - 1.2 * lu, eL = -0.7 + 2.2 * ll; if (lu > 0.7) eL = lerp(eL, Math.max(eL, -0.06), (lu - 0.7) / 0.3);
    var sx = U.wob(t, f.seed * 1.7, 0.45) * 0.02, sy = U.wob(t, f.seed * 2.9, 0.4) * 0.012;
    var lx = clamp(st.lookX, -0.5, 0.5) + sx, ly = clamp(st.lookY, -0.4, 0.4) + sy, pu = clamp(st.pupil, 0.2, 1.1);
    for (i = 0; i < F.eyes.length; i++) {
      var e = F.eyes[i]; e.lidU.rotation.x = -eU; e.lidL.rotation.x = -eL; e.lidL.visible = eL > -0.12; e.eye.rotation.set(-ly, lx, 0); e.pup.scale.set(ER * 1.019 * pu, ER * 1.019 * pu, ER * 1.019);
    }
    var bu = st.browUp, bi = st.browIn;
    for (i = 0; i < F.brows.length; i++) {
      var b = F.brows[i], s = b.s;
      b.g.rotation.set(-(0.34 + bu * 0.15 - (bi < 0 ? -bi * 0.02 : 0) - (bi > 0 ? bi * 0.02 : 0)), s * (0.32 + st.browGap * 0.05 + (bi < 0 ? bi * 0.02 : 0)), 0);
      b.at.rotation.z = -s * bi * 0.5 + s * 0.0; b.at.position.y = 0;
    }
    /* decals: redraw only when the quantised params change */
    var qv = st.quiver, qa = Math.round(U.wob(t, f.seed + 1.3, 2.2) * qv * 4) / 4, qb = Math.round(U.wob(t, f.seed + 2.9, 2.2) * qv * 4) / 4;
    var q = { open: Math.round(clamp(st.open, 0, 1) * 25) / 25, smile: Math.round(clamp(st.smile, -1, 1) * 20) / 20, wide: Math.round(st.wide * 20) / 20, round: Math.round(clamp(st.round, 0, 1) * 20) / 20, teeth: Math.round(clamp(st.teeth, 0, 1) * 10) / 10, qa: qa, qb: qb };
    var key = q.open + '|' + q.smile + '|' + q.wide + '|' + q.round + '|' + q.teeth + '|' + qa + '|' + qb + '|' + F.lipCol;
    if (key !== F.key) { F.key = key; drawMouth(F.mx, q, F.lipCol); F.mt.needsUpdate = true; }
    var ph = Math.round((((t * 0.33 + f.seed * 0.37) % 1)) * 12) / 12;
    var ek = (Math.round(st.sweat * 10) / 10) + '|' + (Math.round(st.tear * 10) / 10) + '|' + (Math.round(st.blush * 10) / 10) + '|' + ((st.sweat > 0.02 || st.tear > 0.02) ? ph : 0);
    if (ek !== F.exKey) { F.exKey = ek; drawExtras(F.ex, { sweat: st.sweat, tear: st.tear, blush: st.blush }, ph); F.et.needsUpdate = true; }
  };
  /* gaze angles (relative to the head) that look at a world point; assign to state.lookX / lookY */
  var lookAt = function (f, v) {
    f.head.updateWorldMatrix(true, false); var l = f.head.worldToLocal(v.clone()); l.y -= HC;
    return { lookX: Math.atan2(l.x, l.z), lookY: Math.atan2(l.y, Math.hypot(l.x, l.z)) };
  };

  return { state: state, mix: mix, talk: talk, build: build, apply: apply, lookAt: lookAt, PRESETS: PRE, DEFAULTS: DEF, G: G, shade: shade, mesh: mesh, R: R, HC: HC };
})();
