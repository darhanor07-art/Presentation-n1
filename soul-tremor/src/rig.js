/* Stick-figure rig factory + death figure. Poses are flat objects of joint angles (radians, "forward/flex/outward positive"). */
var RIG = (function () {
  var T = THREE, U = UT;
  var POSE0 = { lean: 0, twist: 0, hx: 0, hy: 0, hz: 0, lsx: 0, lsz: 0.08, lel: 0.15, rsx: 0, rsz: 0.08, rel: 0.15,
    lhx: 0, lhz: 0.02, lkn: 0.03, rhx: 0, rhz: 0.02, rkn: 0.03, ry: 0 };
  var KEYS = Object.keys(POSE0);
  var pose = function (o) { var p = {}; for (var i = 0; i < KEYS.length; i++) p[KEYS[i]] = o && o[KEYS[i]] !== undefined ? o[KEYS[i]] : POSE0[KEYS[i]]; return p; };
  var mix = function (a, b, k) { var p = {}; for (var i = 0; i < KEYS.length; i++) p[KEYS[i]] = a[KEYS[i]] + (b[KEYS[i]] - a[KEYS[i]]) * k; return p; };
  var add = function (a, b, s) { var p = {}; for (var i = 0; i < KEYS.length; i++) p[KEYS[i]] = a[KEYS[i]] + (b[KEYS[i]] || 0) * (s === undefined ? 1 : s); return p; };

  var ROLES = {
    witness: { torso: '#e8b25a', legs: '#e9e6df', skin: '#e9e6df', accent: '#ffb347', scarf: true },
    police:  { torso: '#5878c4', legs: '#4562a8', skin: '#e9e6df', accent: '#1d2f5c', cap: true, stripe: true },
    medic:   { torso: '#f4f4f0', legs: '#f0f0ec', skin: '#f2f0ea', accent: '#d42a2a', cross: true },
    passer:  { torso: '#b9bcc2', legs: '#a6a9b0', skin: '#c8c6c0' },
    passer2: { torso: '#c2b7b2', legs: '#aaa4a8', skin: '#c8c6c0' },
    deceased:{ torso: '#a9adb5', legs: '#9498a0', skin: '#bdbbb6' }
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

  var make = function (role, opts) {
    opts = opts || {}; var R = ROLES[role], f = { role: role, mats: [], baseCols: [] }, S = opts.scale || 1;
    var mk = function (hex, rough) { var m = new T.MeshStandardMaterial({ color: new T.Color(hex), roughness: rough || 0.8, metalness: 0, emissive: new T.Color(hex), emissiveIntensity: 0.28 }); f.mats.push(m); f.baseCols.push(m.color.clone()); return m; };
    var mSkin = mk(R.skin), mTorso = mk(R.torso), mLegs = mk(R.legs);
    f.mTorso = mTorso;
    f.root = new T.Group(); f.root.rotation.order = 'YXZ';
    var body = new T.Group(); body.scale.setScalar(S); f.root.add(body); f.body = body;
    f.hips = new T.Group(); f.hips.position.y = 0.95; body.add(f.hips);
    f.pelvis = new T.Group(); f.hips.add(f.pelvis);                       /* hip bar (kept as pelvis so 2a code can hide it) */
    var hb = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.2, 6), mLegs); hb.rotation.z = Math.PI / 2; f.pelvis.add(hb);
    f.spine = new T.Group(); f.hips.add(f.spine);
    var torso = capsule(0.5, 0.032, mTorso); torso.position.y = 0.27; f.spine.add(torso);
    f.chest = new T.Group(); f.chest.position.y = 0.34; f.spine.add(f.chest);
    var sb = new T.Mesh(new T.CylinderGeometry(0.028, 0.028, 0.4, 6), mTorso); sb.rotation.z = Math.PI / 2; sb.position.y = 0.14; f.chest.add(sb);
    var neck = new T.Mesh(new T.CylinderGeometry(0.02, 0.022, 0.09, 6), mSkin); neck.position.y = 0.2; f.chest.add(neck);
    f.head = new T.Group(); f.head.position.y = 0.26; f.chest.add(f.head);
    var hm = ball(0.12, mSkin); hm.position.y = 0.09; f.head.add(hm);
    if (R.scarf) { var sc = new T.Mesh(new T.TorusGeometry(0.06, 0.026, 8, 16), mk(R.accent)); sc.rotation.x = Math.PI / 2; sc.position.y = 0.19; f.chest.add(sc);
      var tail = capsule(0.12, 0.022, f.mats[f.mats.length - 1]); tail.position.set(0.05, 0.1, 0.05); tail.rotation.z = 0.2; f.chest.add(tail); }
    if (R.cap) { var capM = mk(R.accent); capM.emissiveIntensity = 0.35; var cap = new T.Mesh(new T.CylinderGeometry(0.115, 0.125, 0.06, 16), capM); cap.position.y = 0.2; f.head.add(cap);
      var brim = new T.Mesh(new T.BoxGeometry(0.18, 0.014, 0.1), capM); brim.position.set(0, 0.175, 0.12); f.head.add(brim); }
    if (R.stripe) { var stM = new T.MeshBasicMaterial({ color: 0xd8e4ff }); var st = new T.Mesh(new T.BoxGeometry(0.075, 0.02, 0.012), stM); st.position.set(0, 0.2, 0.034); f.spine.add(st); }
    if (R.cross) { var cm = new T.MeshBasicMaterial({ color: 0xd42a2a }), c1 = new T.Mesh(new T.BoxGeometry(0.1, 0.03, 0.014), cm), c2 = new T.Mesh(new T.BoxGeometry(0.03, 0.1, 0.014), cm);
      c1.position.set(0, 0.3, 0.04); c2.position.copy(c1.position); f.spine.add(c1); f.spine.add(c2); }
    f.arm = {}; f.leg = {};
    [-1, 1].forEach(function (s) {
      var key = s < 0 ? 'r' : 'l';
      var up = limb(f.chest, s * 0.2, 0.14, 0.27, 0.027, mTorso);
      var lo = limb(up.end, 0, 0, 0.25, 0.025, mSkin);
      var hand = ball(0.036, mSkin); hand.position.y = -0.02; lo.end.add(hand);
      f.arm[key] = { sh: up.g, el: lo.g, wr: lo.end, s: s };
      var ul = limb(f.hips, s * 0.1, -0.02, 0.4, 0.032, mLegs);
      var ll = limb(ul.end, 0, 0, 0.4, 0.029, mLegs);
      var foot = capsule(0.08, 0.026, mLegs); foot.rotation.x = Math.PI / 2; foot.position.set(0, -0.03, 0.05); ll.end.add(foot);
      f.leg[key] = { hp: ul.g, kn: ll.g, s: s };
    });
    /* soul orb + shiver ring */
    f.soul = new T.Group(); f.soul.position.set(0, 0.12, 0.06); f.chest.add(f.soul); f.soul.visible = false;
    var orb = new T.Mesh(new T.SphereGeometry(0.05, 12, 10), new T.MeshBasicMaterial({ color: 0xfff6dc })); f.soul.add(orb);
    f.glow = new T.Sprite(new T.SpriteMaterial({ map: getGlow(), color: 0xffd98a, blending: T.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false }));
    f.glow.scale.set(0.5, 0.5, 1); f.soul.add(f.glow); f.orb = orb;
    f.ring = new T.Sprite(new T.SpriteMaterial({ map: getRing(), color: 0xfff0c0, blending: T.AdditiveBlending, transparent: true, depthWrite: false, depthTest: false, opacity: 0 })); f.soul.add(f.ring);
    f.shadow = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ map: getBlob(), transparent: true, depthWrite: false, opacity: 0.85 }));
    f.shadow.rotation.x = -Math.PI / 2; f.shadow.position.y = 0.01; f.shadow.scale.setScalar(0.8 * S); f.shadowHolder = new T.Group(); f.shadowHolder.add(f.shadow);
    f.jacket = null; f.seed = opts.seed || 1; f.phone = null;
    f.group = new T.Group(); f.group.add(f.root); f.group.add(f.shadowHolder);
    return f;
  };

  /* deterministic tremor: amp 0..1.2 -> radians-ish noise on arms, legs, head, jaw */
  var tremble = function (p, t, amp, seed) {
    if (!amp) return p; var q = {}; for (var k in p) q[k] = p[k]; var w = U.wob, s = seed * 3.7;
    var a = amp * 0.2;
    q.lsx += w(t, s + 1, 1.6) * a; q.rsx += w(t, s + 2, 1.6) * a; q.lel += w(t, s + 3, 1.7) * a * 1.3; q.rel += w(t, s + 4, 1.7) * a * 1.3;
    q.lsz += w(t, s + 5, 1.5) * a * 0.6; q.rsz += w(t, s + 6, 1.5) * a * 0.6;
    q.lkn += Math.abs(w(t, s + 7, 1.9)) * a * 1.1; q.rkn += Math.abs(w(t, s + 8, 1.9)) * a * 1.1;
    q.lhx += w(t, s + 9, 1.4) * a * 0.4; q.rhx += w(t, s + 10, 1.4) * a * 0.4;
    q.hx += w(t, s + 11, 1.8) * a * 0.5; q.hy += w(t, s + 12, 1.8) * a * 0.6; q.lean += w(t, s + 13, 1.2) * a * 0.25;
    q.ry += w(t, s + 14, 1.9) * 0.012 * amp;
    return q;
  };
  var apply = function (f, p) {
    f.hips.position.y = 0.95 + p.ry; f.spine.rotation.set(p.lean, p.twist, 0);
    f.head.rotation.set(p.hx, p.hy, p.hz);
    var A = f.arm, L = f.leg;
    A.l.sh.rotation.set(-p.lsx, 0, A.l.s * p.lsz); A.l.el.rotation.set(-p.lel, 0, 0);
    A.r.sh.rotation.set(-p.rsx, 0, A.r.s * p.rsz); A.r.el.rotation.set(-p.rel, 0, 0);
    L.l.hp.rotation.set(-p.lhx, 0, L.l.s * p.lhz); L.l.kn.rotation.set(p.lkn, 0, 0);
    L.r.hp.rotation.set(-p.rhx, 0, L.r.s * p.rhz); L.r.kn.rotation.set(p.rkn, 0, 0);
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
    for (var i = 0; i < f.mats.length; i++) { f.mats[i].color.copy(f.baseCols[i]).lerp(SIL, k); f.mats[i].emissive.copy(f.baseCols[i]); f.mats[i].emissiveIntensity = 0.28 * (1 - 0.85 * k); }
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

  return { POSE0: POSE0, pose: pose, mix: mix, add: add, make: make, apply: apply, tremble: tremble, walk: walk, setTone: setTone, makeDeath: makeDeath, setDeathOpacity: setDeathOpacity, getGlow: getGlow, getRing: getRing, ROLES: ROLES };
})();
