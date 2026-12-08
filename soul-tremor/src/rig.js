/* Stick-figure rig factory + death figure. Poses are flat objects of joint angles (radians, "forward/flex/outward positive"). */
var RIG = (function () {
  var T = THREE, U = UT;
  var POSE0 = { lean: 0, twist: 0, hx: 0, hy: 0, hz: 0, lsx: 0, lsz: 0.08, lel: 0.15, rsx: 0, rsz: 0.08, rel: 0.15,
    lhx: 0, lhz: 0.02, lkn: 0.03, rhx: 0, rhz: 0.02, rkn: 0.03, ry: 0, lgrip: 0.18, rgrip: 0.18, lwz: 0, rwz: 0, fan: 0 };
  var KEYS = Object.keys(POSE0);
  var pose = function (o) { var p = {}; for (var i = 0; i < KEYS.length; i++) p[KEYS[i]] = o && o[KEYS[i]] !== undefined ? o[KEYS[i]] : POSE0[KEYS[i]]; return p; };
  var mix = function (a, b, k) { var p = {}; for (var i = 0; i < KEYS.length; i++) p[KEYS[i]] = a[KEYS[i]] + (b[KEYS[i]] - a[KEYS[i]]) * k; return p; };
  var add = function (a, b, s) { var p = {}; for (var i = 0; i < KEYS.length; i++) p[KEYS[i]] = a[KEYS[i]] + (b[KEYS[i]] || 0) * (s === undefined ? 1 : s); return p; };

  var ROLES = {
    witness: { skin: '#e0b896', torso: '#e3a23a', legs: '#2e3b57', shoe: '#f4f2ec', sole: '#d6d3cc', kind: 'hoodie', hair: 'short', hairCol: '#14100d', face: 'fear', iris: '#4a2c1a', lip: '#a8484a' },
    police:  { skin: '#d2a37e', torso: '#1c2c58', legs: '#222c47', shoe: '#0e1014', boots: true, kind: 'jacket', vest: '#b9d92a', belt: '#101216', hat: 'police', hair: 'short2', hairCol: '#2a1d15', face: 'calm', iris: '#3f2a1c' },
    medic:   { skin: '#c08c66', torso: '#2a86a6', legs: '#242c3a', shoe: '#12151b', kind: 'jacket', medic: true, belt: '#161a22', hair: 'short2', hairCol: '#20160f', face: 'calm', iris: '#3b2418' },
    woman:   { skin: '#e6bd9c', torso: '#cdb594', legs: '#3a3438', shoe: '#4a342a', kind: 'coat', scarf: '#a8453a', hair: 'long', hairCol: '#1e1512', female: true, face: 'neutral', iris: '#4a2c1a', lip: '#c45a60', belt: '#8b6f50' },
    oldman:  { skin: '#d6a785', torso: '#7b838e', legs: '#3a3e47', shoe: '#2a2220', kind: 'oldcoat', hair: 'grey', hairCol: '#cfcfd0', browCol: '#b8b8ba', hat: 'flat', capCol: '#555d67', face: 'neutral', iris: '#4a3a2a', scarf: '#6a6f78', lip: '#b36a62' },
    caller:  { skin: '#d2a37e', torso: '#24272d', legs: '#3d5a80', shoe: '#c9cbd0', sole: '#8b8e94', kind: 'puffer', hair: 'short2', hairCol: '#33241b', face: 'neutral', iris: '#3b2418', cuff: '#15171b' },
    passer:  { skin: '#d9ad8c', torso: '#7d8590', legs: '#3d4048', shoe: '#2a2a2e', kind: 'jacket', hair: 'short2', hairCol: '#2a1d15', face: 'neutral' },
    passer2: { skin: '#caa07e', torso: '#8a7d78', legs: '#44424a', shoe: '#2a2a2e', kind: 'jacket', hair: 'short', hairCol: '#1f1a17', face: 'neutral' },
    deceased:{ skin: '#c9a487', torso: '#2b2f38', legs: '#23262d', shoe: '#14151a', kind: 'jacket', hair: 'short', hairCol: '#17110e', face: 'closed' }
  };
  var SIL = new T.Color('#0c121a');
  var glowTex = null, ringTex = null;
  var getGlow = function () {
    if (glowTex) return glowTex; var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d');
    var g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); glowTex = new T.CanvasTexture(c); return glowTex;
  };
  var getRing = function () {
    if (ringTex) return ringTex; var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d');
    var g = x.createRadialGradient(64, 64, 40, 64, 64, 62); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.7, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); ringTex = new T.CanvasTexture(c); return ringTex;
  };
  var blobTex = null;
  var getBlob = function () {
    if (blobTex) return blobTex; var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d');
    var g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(0.55, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); blobTex = new T.CanvasTexture(c); return blobTex;
  };
  var capsule = function (len, r, mat) { return new T.Mesh(new T.CapsuleGeometry(r, len, 3, 8), mat); };
  var ball = function (r, mat) { return new T.Mesh(new T.SphereGeometry(r, 10, 8), mat); };
  /* limb: group at the joint; thin capsule hangs down; child group at the end for the next joint; tiny joint ball */
  var limb = function (parent, x, y, len, r, mat) {
    var g = new T.Group(); g.position.set(x, y, 0); parent.add(g);
    var m = capsule(len, r, mat); m.position.y = -len / 2 - r * 0.2; g.add(m); g.add(ball(r * 1.25, mat));
    var end = new T.Group(); end.position.y = -len - r * 0.4; g.add(end);
    return { g: g, end: end };
  };

  /* ---------- body parts ---------- */
  var ELL = [1.42, 1, 0.86];                                   /* torso lathe -> elliptical cross-section */
  var G = FACE.G, mesh = FACE.mesh, shade = FACE.shade;
  var lerp = U.lerp;
  var PROF = {
    base: [[-0.09, 0.112], [0.0, 0.114], [0.12, 0.094], [0.26, 0.1], [0.4, 0.108], [0.46, 0.102], [0.5, 0.078], [0.535, 0.045]],
    coat: [[-0.56, 0.15], [-0.3, 0.132], [-0.1, 0.112], [0.12, 0.094], [0.26, 0.1], [0.4, 0.108], [0.46, 0.102], [0.5, 0.078], [0.535, 0.045]],
    oldcoat: [[-0.32, 0.138], [-0.1, 0.118], [0.12, 0.096], [0.26, 0.103], [0.4, 0.11], [0.46, 0.103], [0.5, 0.078], [0.535, 0.045]]
  };
  var profFn = function (kind) {
    var pts = PROF[kind === 'coat' || kind === 'oldcoat' ? kind : 'base'], puff = kind === 'puffer';
    var fn = function (y) {
      var r, i; if (y <= pts[0][0]) r = pts[0][1]; else if (y >= pts[pts.length - 1][0]) r = pts[pts.length - 1][1];
      else for (i = 0; i < pts.length - 1; i++) if (y < pts[i + 1][0]) { var k = (y - pts[i][0]) / (pts[i + 1][0] - pts[i][0]); k = k * k * (3 - 2 * k); r = lerp(pts[i][1], pts[i + 1][1], k); break; }
      if (puff) r = r * (1.07 + 0.05 * Math.cos((y + 0.09) / 0.098 * 6.2832)) ;
      return r;
    };
    fn.y0 = pts[0][0]; return fn;
  };
  var latheGeo = function (kind, extra, y0, y1) {
    return G('lathe' + kind + extra + y0 + y1, function () {
      var fn = profFn(kind), n = kind === 'puffer' ? 44 : 22, v = [new T.Vector2(0.001, y0)], i;
      for (i = 0; i <= n; i++) { var y = y0 + (y1 - y0) * i / n; v.push(new T.Vector2(fn(y) + extra, y)); }
      v.push(new T.Vector2(0.001, y1 + 0.01)); return new T.LatheGeometry(v, 28);
    });
  };
  var box = function (w, h, d) { return G('box' + [w, h, d], function () { return new T.BoxGeometry(w, h, d); }); };
  var cyl = function (rt, rb, h, seg) { return G('cyl' + [rt, rb, h, seg], function () { return new T.CylinderGeometry(rt, rb, h, seg || 16); }); };
  var capG = function (r, l) { return G('capsule' + [r, l], function () { return new T.CapsuleGeometry(r, l, 4, 10); }); };
  var sphG = function (r, a, b) { return G('sph' + [r, a, b], function () { return new T.SphereGeometry(r, a || 14, b || 10); }); };

  /* hand: palm + 4 two-segment fingers + thumb; grip 0 (open) .. 1 (fist) */
  var makeHand = function (wr, s, mat) {
    var h = { s: s, f1: [], f2: [], th: null, th2: null };
    var palm = mesh(sphG(0.034), mat, wr, -s * 0.004, -0.04, 0, 0.52, 1.1, 0.98);
    var zs = [0.0255, 0.0085, -0.0085, -0.0255], l1 = [0.021, 0.024, 0.022, 0.017], l2 = [0.017, 0.02, 0.018, 0.014], i;
    for (i = 0; i < 4; i++) {
      var g1 = new T.Group(); g1.position.set(-s * 0.012, -0.07, zs[i]); wr.add(g1); mesh(capG(0.0085, l1[i]), mat, g1, 0, -l1[i] / 2 - 0.004, 0);
      var g2 = new T.Group(); g2.position.y = -l1[i] - 0.012; g1.add(g2); mesh(capG(0.0078, l2[i]), mat, g2, 0, -l2[i] / 2 - 0.002, 0);
      h.f1.push(g1); h.f2.push(g2);
    }
    var t1 = new T.Group(); t1.position.set(-s * 0.02, -0.036, 0.024); wr.add(t1); mesh(capG(0.0105, 0.02), mat, t1, 0, -0.016, 0);
    var t2 = new T.Group(); t2.position.y = -0.034; t1.add(t2); mesh(capG(0.0095, 0.014), mat, t2, 0, -0.012, 0);
    h.th = t1; h.th2 = t2; return h;
  };
  var setGrip = function (f, side, g) {
    var h = f.hand[side], s = h.s, i; g = U.clamp(g, 0, 1);
    for (i = 0; i < 4; i++) { h.f1[i].rotation.z = -s * (0.1 + 0.05 * i + g * (1.4 - 0.05 * i)); h.f2[i].rotation.z = -s * (0.12 + g * 1.5); }
    h.th.rotation.set(-0.5 + g * 0.1, 0, -s * (0.25 + g * 0.35)); h.th.rotation.y = -s * g * 0.6; h.th2.rotation.z = -s * (0.15 + g * 0.8);
  };

  var make = function (role, opts) {
    opts = opts || {}; var R0 = ROLES[role], R = {}, k; for (k in R0) R[k] = R0[k]; for (k in opts) if (opts[k] !== undefined && k !== 'scale' && k !== 'seed') R[k] = opts[k];
    var f = { role: role, mats: [], baseCols: [], emis: [], tonables: [] }, S = opts.scale || 1;
    var mk = function (hex, rough, emis) { var m = new T.MeshStandardMaterial({ color: new T.Color(hex), roughness: rough || 0.8, metalness: 0, emissive: new T.Color(hex), emissiveIntensity: emis === undefined ? 0.28 : emis }); f.mats.push(m); f.baseCols.push(m.color.clone()); f.emis.push(m.emissiveIntensity); return m; };
    var bas = function (hex) { var m = new T.MeshBasicMaterial({ color: new T.Color(hex) }); f.tonables.push({ m: m, c: m.color.clone() }); return m; };
    var mSkin = mk(R.skin, 0.65, 0.24), mTorso = mk(R.torso), mLegs = mk(R.legs);       /* order matters: mats[0..2] = skin, torso, legs */
    f.mTorso = mTorso; f.mSkin = mSkin; f.mLegs = mLegs; f.seed = opts.seed || 1; f.props = {};
    f.root = new T.Group(); f.root.rotation.order = 'YXZ';
    var body = new T.Group(); body.scale.setScalar(S); f.root.add(body); f.body = body;
    f.hips = new T.Group(); f.hips.position.y = 0.95; body.add(f.hips);
    f.pelvis = new T.Group(); f.hips.add(f.pelvis);                       /* hips (kept as pelvis so scene code can hide it) */
    if (kind !== 'coat' && kind !== 'oldcoat') mesh(sphG(0.1, 16, 10), mLegs, f.pelvis, 0, -0.045, 0, 1.25, 0.78, 0.9);
    f.spine = new T.Group(); f.hips.add(f.spine);
    var kind = R.kind || 'jacket', pr = profFn(kind), y0 = pr.y0;
    /* torso shell */
    var sh = mesh(latheGeo(kind, 0, y0, 0.535), mTorso, f.spine, 0, 0, 0, ELL[0], ELL[1], ELL[2]);
    var surf = function (y, x, extra) { var r = pr(y) + (extra || 0), xr = r * ELL[0], zr = r * ELL[2], q = Math.min(0.97, Math.abs(x) / xr); return { z: zr * Math.sqrt(1 - q * q), ry: Math.asin(q) * Math.sign(x || 1) * 0.9 }; };
    var band = function (y, h, extra, mat, a, b) { var m = mesh(cyl(1, 1, h, 28), mat, f.spine, 0, y, 0, (pr(y) + extra) * ELL[0], 1, (pr(y) + extra) * ELL[2]); return m; };
    var strip = function (x, ya, yb, w, extra, mat) {                                  /* vertical strip following the torso front */
      var n = 6; for (var i = 0; i < n; i++) { var y = ya + (yb - ya) * (i + 0.5) / n, sf = surf(y, x, extra); var m = mesh(box(w, (yb - ya) / n * 1.15, 0.006), mat, f.spine, x, y, sf.z, 1); m.rotation.y = sf.ry; }
    };
    f.chest = new T.Group(); f.chest.position.y = 0.34; f.spine.add(f.chest);
    var neck = mesh(cyl(0.043, 0.048, 0.1, 14), mSkin, f.chest, 0, 0.17, 0, 1);
    f.head = new T.Group(); f.head.position.y = 0.215; f.chest.add(f.head);
    mesh(new T.TorusGeometry(0.058, kind === 'hoodie' ? 0.026 : 0.02, 10, 24), R.collar ? mk(R.collar, 0.8) : mTorso, f.spine, 0, 0.525, 0, 1).rotation.x = PI2;
    /* belt / zipper / role details */
    if (R.belt) band(0.01, 0.026, 0.008, mk(R.belt, 0.5, 0.15));
    if (kind === 'jacket' || kind === 'puffer' || kind === 'coat' || kind === 'oldcoat') strip(0, y0 + 0.02, 0.5, 0.007, 0.006, mk(shade(R.torso, -0.45), 0.6, 0.1));
    if (kind === 'hoodie') {
      var mH = mk(shade(R.torso, -0.1), 0.85);
      mesh(sphG(0.075, 16, 12), mH, f.spine, 0, 0.5, -0.085, 1.45, 0.8, 0.85);
      band(-0.075, 0.03, 0.007, mk(shade(R.torso, -0.2), 0.85)); [-1, 1].forEach(function (s) { mesh(capG(0.0045, 0.08), mk('#f1e8d2', 0.6), f.spine, s * 0.028, 0.43, surf(0.43, s * 0.028, 0.002).z, 1); });
    }
    if (R.vest) {
      var mV = mk(R.vest, 0.6, 0.55), mSil = mk('#d9e0e8', 0.35, 0.8);
      mesh(latheGeo(kind, 0.011, 0.0, 0.47), mV, f.spine, 0, 0, 0, ELL[0], 1, ELL[2]);
      band(0.14, 0.03, 0.014, mSil); band(0.32, 0.03, 0.014, mSil); strip(0.055, 0.14, 0.455, 0.024, 0.012, mSil); strip(-0.055, 0.14, 0.455, 0.024, 0.012, mSil);
      mesh(box(0.15, 0.028, 0.006), mSil, f.spine, 0, 0.32, -surf(0.32, 0, 0.012).z, 1);
      /* radio (P1) / badge */
      if (R.radio) { var mRad = mk('#15181f', 0.4, 0.1); var rd = mesh(box(0.05, 0.08, 0.03), mRad, f.spine, 0.1, 0.4, 0.056, 1); rd.rotation.y = 0.55; var an = mesh(cyl(0.003, 0.003, 0.085, 6), mRad, rd, 0.016, 0.075, -0.004, 1); mesh(sphG(0.006, 8, 6), mk('#e8453a', 0.4, 0.5), rd, -0.012, 0.04, 0.016, 1); mesh(box(0.034, 0.02, 0.004), mk('#8a93a0', 0.4, 0.2), rd, 0, 0.01, 0.016, 1); }
      var bg = mesh(sphG(0.011, 10, 8), mk('#e8c04a', 0.3, 0.4), f.spine, -0.07, 0.38, surf(0.38, -0.07, 0.012).z, 1, 1, 0.35);
    }
    if (R.medic) {
      var mW = mk('#f3f5f2', 0.5, 0.6), mRd = mk('#d63a2f', 0.5, 0.4);
      band(0.1, 0.035, 0.008, mW); band(0.1, 0.01, 0.011, mRd); band(-0.05, 0.02, 0.008, mW);
      var pz = surf(0.34, 0.075, 0.003); var pt = mesh(box(0.058, 0.058, 0.007), mW, f.spine, 0.075, 0.34, pz.z, 1); pt.rotation.y = pz.ry;
      mesh(box(0.042, 0.012, 0.004), mRd, pt, 0, 0, 0.005, 1); mesh(box(0.012, 0.042, 0.004), mRd, pt, 0, 0, 0.005, 1);
      var bz = mesh(box(0.14, 0.07, 0.007), mW, f.spine, 0, 0.32, -surf(0.32, 0, 0.003).z, 1); mesh(box(0.1, 0.014, 0.004), mRd, bz, 0, 0, -0.005, 1); mesh(box(0.014, 0.1, 0.004), mRd, bz, 0, 0, -0.005, 1);
    }
    if (kind === 'coat') {                                                           /* buttons + belt-less long coat, scarf */
      var mBt = mk(shade(R.torso, -0.5), 0.5, 0.1); for (var bi = 0; bi < 4; bi++) { var by = 0.35 - bi * 0.16; mesh(sphG(0.009, 8, 6), mBt, f.spine, 0.018, by, surf(by, 0.018, 0.003).z, 1); }
    }
    if (R.scarf) {
      var mSc = mk(R.scarf, 0.9, 0.25); var sc = mesh(new T.TorusGeometry(0.058, 0.03, 10, 22), mSc, f.chest, 0, 0.17, 0.004, 1); sc.rotation.x = PI2; sc.scale.set(1.12, 1.0, 1.1);
      var tl = mesh(capG(0.026, 0.19), mSc, f.chest, 0.045, 0.02, 0.085, 1, 1, 0.6); tl.rotation.z = 0.08;
      mesh(box(0.05, 0.012, 0.01), mk(shade(R.scarf, 0.35), 0.9, 0.2), f.chest, 0.047, -0.04, 0.1, 1);
    }
    /* head + face */
    var hairOpt = R.hair, hat = R.hat;
    FACE.build(f, { head: f.head, mk: mk, bas: bas, skin: R.skin, iris: R.iris, brow: R.browCol, lip: R.lip || FACE.shade(R.skin, -0.0), hair: hairOpt, hairCol: R.hairCol, hat: hat, capCol: R.capCol, lashes: R.female, lod: opts.lod });
    f.fs = FACE.state(opts.face || R.face || 'neutral');
    /* arms */
    f.arm = {}; f.leg = {}; f.hand = {};
    var mSleeve = mTorso, mCuff = mk(R.cuff || shade(R.torso, -0.25), 0.85), mBoot = mk(R.shoe, 0.4, 0.2), mSole = mk(R.sole || '#2a2a2c', 0.6, 0.2);
    [-1, 1].forEach(function (s) {
      var key = s < 0 ? 'r' : 'l';
      var sg = new T.Group(); sg.position.set(s * 0.19, 0.12, 0); f.chest.add(sg);
      var puff = kind === 'puffer' ? 1.12 : 1, sr = 0.05 * puff;
      mesh(sphG(sr, 14, 10), mSleeve, sg, 0, 0, 0, 1);
      mesh(cyl(sr, sr * 0.84, 0.3, 14), mSleeve, sg, 0, -0.14, 0, 1);
      var eg = new T.Group(); eg.position.y = -0.28; sg.add(eg); mesh(sphG(sr * 0.86, 12, 8), mSleeve, eg, 0, 0, 0, 1);
      mesh(cyl(sr * 0.84, sr * 0.7, 0.27, 14), mSleeve, eg, 0, -0.13, 0, 1);
      var wr = new T.Group(); wr.position.y = -0.26; eg.add(wr);
      mesh(cyl(sr * 0.72, sr * 0.72, 0.03, 14), mCuff, eg, 0, -0.248, 0, 1);
      if (R.medic) mesh(cyl(sr * 0.76, sr * 0.76, 0.03, 14), mk('#f3f5f2', 0.5, 0.6), eg, 0, -0.17, 0, 1);
      if (R.vest) mesh(cyl(sr * 0.93, sr * 0.93, 0.02, 14), mk('#d9e0e8', 0.35, 0.8), sg, 0, -0.12, 0, 1);
      f.arm[key] = { sh: sg, el: eg, wr: wr, s: s };
      f.hand[key] = makeHand(wr, s, mSkin); setGrip(f, key, 0.18);
      /* legs */
      var hp = new T.Group(); hp.position.set(s * 0.075, -0.02, 0); f.hips.add(hp);
      var lr = 0.08; mesh(sphG(lr * 0.8, 14, 10), mLegs, hp, 0, 0, 0, 1); mesh(cyl(lr * 0.85, lr * 0.76, 0.41, 14), mLegs, hp, 0, -0.205, 0, 1);
      var kn = new T.Group(); kn.position.y = -0.411; hp.add(kn); mesh(sphG(lr * 0.78, 12, 8), mLegs, kn, 0, 0, 0, 1);
      mesh(cyl(lr * 0.78, lr * 0.62, 0.45, 14), mLegs, kn, 0, -0.225, 0, 1);
      var an = new T.Group(); an.position.y = -0.411; kn.add(an);
      if (R.boots) mesh(cyl(0.058, 0.064, 0.16, 14), mBoot, an, 0, -0.03, 0, 1);
      var shoe = mesh(sphG(1, 16, 12), mBoot, an, 0, -0.072, 0.036, 0.06, 0.045, 0.112); mesh(sphG(1, 16, 8), mSole, an, 0, -0.108, 0.036, 0.063, 0.012, 0.116);
      f.leg[key] = { hp: hp, kn: kn, an: an, s: s };
    });
    if (R.notepad) {
      var np = new T.Group(); np.position.set(0.0, -0.045, 0.045); f.arm.l.wr.add(np); np.rotation.set(0.0, 0.0, 0);
      mesh(box(0.012, 0.1, 0.075), mk('#f1eee2', 0.9, 0.3), np, 0, 0, 0, 1); mesh(box(0.006, 0.104, 0.079), mk('#2a2e38', 0.7, 0.1), np, -0.01, 0, 0, 1);
      var pen = mesh(cyl(0.004, 0.004, 0.13, 6), mk('#1a1a20', 0.4, 0.1), f.arm.r.wr, 0.0, -0.05, 0.02, 1); pen.rotation.x = 0.5; f.props.notepad = np; f.props.pen = pen;
    }
    /* soul orb + shiver ring */
    f.soul = new T.Group(); f.soul.position.set(0, 0.12, 0.06); f.chest.add(f.soul); f.soul.visible = false;
    var orb = new T.Mesh(new T.SphereGeometry(0.05, 12, 10), new T.MeshBasicMaterial({ color: 0xfff6dc, transparent: true, depthTest: false, depthWrite: false })); orb.renderOrder = 6; f.soul.add(orb);
    f.glow = new T.Sprite(new T.SpriteMaterial({ map: getGlow(), color: 0xffd98a, blending: T.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false }));
    f.glow.scale.set(0.5, 0.5, 1); f.glow.renderOrder = 7; f.soul.add(f.glow); f.orb = orb;
    f.ring = new T.Sprite(new T.SpriteMaterial({ map: getRing(), color: 0xfff0c0, blending: T.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false, opacity: 0 })); f.ring.renderOrder = 7; f.soul.add(f.ring);
    f.shadow = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: getBlob(), transparent: true, depthWrite: false, opacity: 0.85 }));
    f.shadow.rotation.x = -Math.PI / 2; f.shadow.position.y = 0.01; f.shadow.scale.setScalar(0.8 * S); f.shadowHolder = new T.Group(); f.shadowHolder.add(f.shadow);
    f.jacket = null; f.phone = null;
    f.group = new T.Group(); f.group.add(f.root); f.group.add(f.shadowHolder);
    apply(f, pose({}), 0);
    return f;
  };
  var PI2 = Math.PI / 2;
  /* soul orb + glow + ring colour (stage B animates it); c = hex / css string / THREE.Color */
  var setSoulColor = function (f, c) {
    f.soulCol = f.soulCol || new T.Color(); f.soulCol.set(c);
    f.glow.material.color.copy(f.soulCol); f.orb.material.color.copy(f.soulCol).lerp(new T.Color(1, 1, 1), 0.6); f.ring.material.color.copy(f.soulCol).lerp(new T.Color(1, 1, 1), 0.3);
  };
  var setFace = function (f, a, over) { f.fs = FACE.state(a, over); return f.fs; };
  var setLOD = function (f, hi) { f.face.setLOD(hi); };

  /* deterministic tremor: amp 0..1.2 -> radians-ish noise on arms, legs, head, jaw */
  var tremble = function (p, t, amp, seed) {
    if (!amp) return p; var q = {}; for (var k in p) q[k] = p[k]; var w = U.wob, s = seed * 3.7;
    if (p.hf) {   /* high-frequency fear vibration (8-12 Hz), tiny: forearms, thighs (through the pinned-foot hip micro motion) and fingers only; torso/head still */
      var hf = function (n) { return (Math.sin(6.2832 * 9.1 * t + s * 3.1 + n * 2.3) * 0.6 + Math.sin(6.2832 * 11.3 * t + s * 1.7 + n * 4.1) * 0.4); };
      q.lel += hf(1) * 0.05 * amp; q.rel += hf(2) * 0.05 * amp; q.lsx += hf(3) * 0.012 * amp; q.rsx += hf(4) * 0.012 * amp;
      q.lwz += hf(5) * 0.05 * amp; q.rwz += hf(6) * 0.05 * amp; q.pwy = hf(7) * 0.003 * amp; q.pwz = hf(8) * 0.004 * amp; q.fj = amp; q.ft = t; return q;
    }
    var a = amp * 0.2;
    q.lsx += w(t, s + 1, 1.6) * a; q.rsx += w(t, s + 2, 1.6) * a; q.lel += w(t, s + 3, 1.7) * a * 1.3; q.rel += w(t, s + 4, 1.7) * a * 1.3;
    q.lsz += w(t, s + 5, 1.5) * a * 0.6; q.rsz += w(t, s + 6, 1.5) * a * 0.6;
    q.lkn += Math.abs(w(t, s + 7, 1.9)) * a * 1.1; q.rkn += Math.abs(w(t, s + 8, 1.9)) * a * 1.1;
    q.lhx += w(t, s + 9, 1.4) * a * 0.4; q.rhx += w(t, s + 10, 1.4) * a * 0.4;
    var hk = p.hk === undefined ? 1 : p.hk; q.hx += w(t, s + 11, 1.8) * a * 0.5 * hk; q.hy += w(t, s + 12, 1.8) * a * 0.6 * hk; q.lean += w(t, s + 13, 1.2) * a * 0.25 * hk;
    q.ry += w(t, s + 14, 1.9) * 0.012 * amp;
    return q;
  };
  /* foot pinning: both ankles are fixed in root space (so, with the root pinned, soles never move, slide, lift or rotate). The hips only micro-translate (p.pwy / p.pwz); a 2-bone sagittal IK
     bends the knees to keep each ankle exactly on its target and the foot flat. */
  var plantFeet = function (f, p) {
    var L = f.leg, Lk = 0.411, k0 = p.pk !== undefined ? p.pk : (p.lkn + p.rkn) / 2, hy = 0.128 + 2 * Lk * Math.cos(k0 / 2) + (p.pwy || 0), hz = p.pwz || 0, zf = { l: 0.03, r: -0.03 };
    f.hips.position.y = hy; f.hips.position.z = hz;
    ['l', 'r'].forEach(function (k) {
      var vy = hy - 0.02 - 0.108, vz = zf[k] - hz, D = Math.min(Math.hypot(vy, vz), 2 * Lk - 1e-5), kk = 2 * Math.acos(D / (2 * Lk)), phi = Math.atan2(vz, vy), r1 = -(phi + kk / 2);
      L[k].hp.rotation.set(r1, 0, L[k].s * p[k === 'l' ? 'lhz' : 'rhz']); L[k].kn.rotation.x = kk; L[k].an.rotation.x = -(r1 + kk);
    });
  };
  var apply = function (f, p, t) {
    f.hips.position.y = 0.95 + p.ry; f.spine.rotation.set(p.lean, p.twist, 0);
    f.head.rotation.set(p.hx, p.hy, p.hz);
    var A = f.arm, L = f.leg;
    A.l.sh.rotation.set(-p.lsx, 0, A.l.s * p.lsz); A.l.el.rotation.set(-p.lel, 0, 0);
    A.r.sh.rotation.set(-p.rsx, 0, A.r.s * p.rsz); A.r.el.rotation.set(-p.rel, 0, 0);
    L.l.hp.rotation.set(-p.lhx, 0, L.l.s * p.lhz); L.l.kn.rotation.set(p.lkn, 0, 0); L.l.an.rotation.x = 0;
    L.r.hp.rotation.set(-p.rhx, 0, L.r.s * p.rhz); L.r.kn.rotation.set(p.rkn, 0, 0); L.r.an.rotation.x = 0;
    if (f.plant) plantFeet(f, p); else f.hips.position.z = 0;
    A.l.wr.rotation.set(0, 0, A.l.s * (p.lwz || 0)); A.r.wr.rotation.set(0, 0, A.r.s * (p.rwz || 0));
    if (f.hand) { if (p.lgrip !== f.lg) { f.lg = p.lgrip; setGrip(f, 'l', p.lgrip); } if (p.rgrip !== f.rg) { f.rg = p.rgrip; setGrip(f, 'r', p.rgrip); } }
    if (f.hand) { var fn = p.fan || 0, fj = p.fj || 0, ft = p.ft || 0; ['l', 'r'].forEach(function (sd, si) { var h = f.hand[sd]; for (var i = 0; i < 4; i++) { h.f1[i].rotation.x = -(1.5 - i) * 0.2 * fn + fj * 0.05 * Math.sin(6.2832 * (9.7 + i * 0.9) * ft + i * 2.1 + si * 5.3); h.f2[i].rotation.x = fj * 0.035 * Math.sin(6.2832 * (10.9 + i * 0.7) * ft + i * 1.3 + si * 2.9); } h.th.rotation.x = fn * 0.25 * (si ? -1 : 1) * 0 + fj * 0.04 * Math.sin(6.2832 * 10.3 * ft + si); }); }
    if (t !== undefined && f.face) FACE.apply(f, f.fs, t);
  };
  /* analytic two-bone IK: set the shoulder/elbow entries of pose p so the wrist of arm `side` reaches the world point `target`. Applies p first (spine/root transforms). */
  var reach = function (f, side, p, target) {
    apply(f, p); f.root.updateWorldMatrix(true, true);
    var A = f.arm[side], s = A.s, v = f.chest.worldToLocal(target.clone()); v.x -= A.sh.position.x; v.y -= A.sh.position.y; v.z -= A.sh.position.z;
    var sc = f.body.scale.x, d0 = Math.hypot(v.x, v.y, v.z), d = U.clamp(d0, 0.07, 0.536), k = d / (d0 || 1), Tx = v.x * k, Ty = v.y * k, Tz = v.z * k;
    var el = Math.acos(U.clamp((d * d - 0.146) / 0.1456, -1, 1)), a = -(0.28 + 0.26 * Math.cos(el)), b = 0.26 * Math.sin(el);
    var phi = Math.asin(U.clamp(Tx / Math.abs(a), -1, 1)), al = Math.atan2(b, a * Math.cos(phi)), sx = al - Math.atan2(Tz, Ty);
    var K = side;
    p[K + 'sx'] = sx; p[K + 'sz'] = phi * s; p[K + 'el'] = el; return p;
  };

  /* walk cycle: ph in cycles; amt 0..1 */
  var walk = function (base, ph, amt) {
    var s = Math.sin(ph * 6.2832), c = Math.cos(ph * 6.2832), q = {}; for (var k in base) q[k] = base[k];
    q.lhx += s * 0.55 * amt; q.rhx -= s * 0.55 * amt; q.lkn += Math.max(0, -c) * 0.7 * amt + 0.05; q.rkn += Math.max(0, c) * 0.7 * amt + 0.05;
    q.lsx -= s * 0.45 * amt; q.rsx += s * 0.45 * amt; q.ry += -Math.abs(c) * 0.025 * amt; q.twist += s * 0.1 * amt; q.lean += 0.04 * amt;
    return q;
  };
  /* tone 0 = normal colours, 1 = silhouette; torsoCol optionally overrides the torso colour (jacket off) */
  var setTone = function (f, k, lightAdd) {
    var i, m;
    for (i = 0; i < f.mats.length; i++) { m = f.mats[i]; m.color.copy(f.baseCols[i]).lerp(SIL, k); m.emissive.copy(f.baseCols[i]); m.emissiveIntensity = f.emis[i] * (1 - 0.85 * k); }
    for (i = 0; i < f.tonables.length; i++) f.tonables[i].m.color.copy(f.tonables[i].c).lerp(SIL, k);
  };

  /* ---------- Death ---------- */
  var makeDeath = function () {
    var d = { mats: [] }, g = new T.Group(); d.group = g;
    var mk = function (hex, o) { var m = new T.MeshStandardMaterial(Object.assign({ color: new T.Color(hex), roughness: 0.9, metalness: 0, transparent: true }, o || {})); d.mats.push(m); return m; };
    var cloakM = mk('#06080c', { side: T.DoubleSide, emissive: new T.Color('#000000') });
    var pts = [[0.62, 0], [0.55, 0.25], [0.42, 0.7], [0.3, 1.2], [0.2, 1.6], [0.17, 1.85], [0.15, 2.0], [0.18, 2.12], [0.14, 2.28], [0.06, 2.42], [0.0, 2.5]].map(function (p) { return new T.Vector2(p[0], p[1]); });
    d.body = new T.Group(); g.add(d.body);
    var cloak = new T.Mesh(new T.LatheGeometry(pts, 24), cloakM); d.body.add(cloak); d.cloak = cloak;
    var shoulder = new T.Mesh(new T.SphereGeometry(0.3, 16, 10), cloakM); shoulder.scale.set(1.15, 0.5, 0.8); shoulder.position.y = 1.75; d.body.add(shoulder);
    var voidM = new T.MeshBasicMaterial({ color: 0x000000, transparent: true }); d.mats.push(voidM);
    var hole = new T.Mesh(new T.SphereGeometry(0.115, 14, 12), voidM); hole.scale.set(0.9, 1.15, 0.6); hole.position.set(0, 2.14, 0.1); d.body.add(hole);
    var rimM = new T.MeshBasicMaterial({ color: 0xcfe4ff, transparent: true, opacity: 0.6 }); d.rimM = rimM;
    var rim = new T.Mesh(new T.TorusGeometry(0.125, 0.012, 6, 24), rimM); rim.position.set(0, 2.14, 0.17); rim.scale.set(0.92, 1.18, 1); d.body.add(rim);
    /* scythe */
    var sc = new T.Group(); sc.position.set(0.38, 0, 0.18); sc.rotation.z = -0.06; d.body.add(sc); d.scythe = sc;
    var shaft = new T.Mesh(new T.CylinderGeometry(0.018, 0.022, 3.0, 8), mk('#2a2118')); shaft.position.y = 1.35; sc.add(shaft);
    var sh = new T.Shape(); sh.moveTo(0, 0); sh.quadraticCurveTo(-0.5, 0.18, -0.95, -0.28); sh.quadraticCurveTo(-0.5, -0.03, 0, -0.07); sh.lineTo(0, 0);
    var blade = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: 0.012, bevelEnabled: false }), mk('#e8f2ff', { metalness: 0.2, roughness: 0.3, emissive: new T.Color('#b7d6ff') }));
    blade.position.set(0.02, 2.82, -0.006); sc.add(blade);
    /* sleeves */
    var arm = capsule(0.5, 0.085, cloakM); arm.position.set(0.28, 1.6, 0.2); arm.rotation.set(-0.7, 0, -0.45); d.body.add(arm);
    var arm2 = capsule(0.5, 0.075, cloakM); arm2.position.set(-0.3, 1.55, 0.13); arm2.rotation.set(-0.5, 0, 0.5); d.body.add(arm2);
    d.aura = new T.Sprite(new T.SpriteMaterial({ map: getGlow(), color: 0x4f78a8, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.4 })); d.aura.scale.set(3.4, 4.2, 1); d.aura.position.set(0, 1.35, -0.5); d.body.add(d.aura);
    d.shadow = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: getBlob(), transparent: true, depthWrite: false, opacity: 0.9 }));
    d.shadow.rotation.x = -Math.PI / 2; d.shadow.position.y = 0.01; d.shadow.scale.setScalar(1.8); d.shadowHolder = new T.Group(); d.shadowHolder.add(d.shadow); g.add(d.shadowHolder);
    return d;
  };
  var setDeathOpacity = function (d, a) { for (var i = 0; i < d.mats.length; i++) d.mats[i].opacity = a; d.rimM.opacity = 0.6 * a; d.aura.material.opacity = 0.42 * a; d.shadow.material.opacity = 0.9 * a; d.aura.material.opacity = 0.42 * a; };

  return { POSE0: POSE0, pose: pose, mix: mix, add: add, make: make, apply: apply, tremble: tremble, walk: walk, setTone: setTone, makeDeath: makeDeath, setDeathOpacity: setDeathOpacity, setSoulColor: setSoulColor, setFace: setFace, setLOD: setLOD, setGrip: setGrip, reach: reach, face: FACE, getGlow: getGlow, getRing: getRing, ROLES: ROLES };
})();
