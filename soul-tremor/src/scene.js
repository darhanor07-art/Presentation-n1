/* WebGL scene: plates (ortho pass), 3D stick-figure cast (perspective pass), front fog (ortho pass). render(t) is a pure function of t. */
var SCN = (function () {
  var T = THREE, U = UT, R = RIG, E = U.EASE, K = U.K, ramp = U.ramp, W = 1080, H = 1920;
  var renderer, plateScene, plateCam, scene, cam, frontScene, plates = {}, voidG, cast = {}, death, lights = {}, fogF = [], dust = [], smoke = [], parapet, pov, cloth, phone, ripples, venom, VN_T = 7, VN_K = 72;
  var VH = { street: 0.62, police: 0.52, corridor: 0.4, st_main: 0.595, st_side: 0.58, st_right: 0.58, st_low: 0.17, st_high: 0.70, st_close: 0.60, st_facade: 0.60, st_close_b: 0.60, st_facade_b: 0.60, st_low_b: 0.17, st_side_b: 0.58 };   /* horizon row (fraction of image height) of each plate */
  var PW = 2.0316, PH = 3.5556;
  var tmp = new T.Vector3(), tmp2 = new T.Vector3();

  /* ---------- helpers ---------- */
  var mkFogTex = function (seed, n) {
    var c = document.createElement('canvas'); c.width = c.height = 256; var x = c.getContext('2d'), id = x.createImageData(256, 256), rnd = U.rng(seed);
    var oct = [[4, 0.5], [8, 0.28], [16, 0.14], [32, 0.08]], grids = oct.map(function (o) { var g = []; for (var i = 0; i < o[0] * o[0]; i++) g.push(rnd()); return g; });
    var sm = function (a) { return a * a * (3 - 2 * a); };
    for (var j = 0; j < 256; j++) for (var i = 0; i < 256; i++) {
      var v = 0;
      for (var o = 0; o < oct.length; o++) {
        var N = oct[o][0], fx = i / 256 * N, fy = j / 256 * N, ix = Math.floor(fx), iy = Math.floor(fy), ax = sm(fx - ix), ay = sm(fy - iy), g = grids[o];
        var a = g[(iy % N) * N + ix % N], b = g[(iy % N) * N + (ix + 1) % N], cc = g[((iy + 1) % N) * N + ix % N], d = g[((iy + 1) % N) * N + (ix + 1) % N];
        v += oct[o][1] * U.lerp(U.lerp(a, b, ax), U.lerp(cc, d, ax), ay);
      }
      v = U.clamp((v - 0.3) * 1.8, 0, 1); var k = (j * 256 + i) * 4; id.data[k] = id.data[k + 1] = id.data[k + 2] = 255; id.data[k + 3] = Math.round(v * 255);
    }
    x.putImageData(id, 0, 0); var tex = new T.CanvasTexture(c); tex.wrapS = tex.wrapT = T.RepeatWrapping; return tex;
  };
  var plateMat = function (tex) {
    return new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false,
      uniforms: { map: { value: tex }, alpha: { value: 1 }, sat: { value: 1 }, dim: { value: 1 }, tint: { value: new T.Color(1, 1, 1) } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform sampler2D map; uniform float alpha,sat,dim; uniform vec3 tint; varying vec2 vUv; void main(){ vec3 c=texture2D(map,vUv).rgb; float l=dot(c,vec3(.299,.587,.114)); c=mix(vec3(l),c,sat)*dim*tint; gl_FragColor=vec4(c,alpha); }' });
  };
  var screenToWorld = function (X, Y, depth, out) {
    tmp.set(X / W * 2 - 1, 1 - Y / H * 2, 0.5).unproject(cam); out.copy(tmp).sub(cam.position).normalize().multiplyScalar(depth).add(cam.position); return out;
  };
  var place = function (f, x, z, head, y) { f.group.position.set(x, 0, z); f.root.position.y = y || 0; f.root.rotation.set(0, head || 0, 0); f.shadowHolder.position.set(0, 0, 0); };
  var show = function (f, v) { f.group.visible = !!v; };

  var ROLE_FACE = { W: 'fear', P1: 'calm', P2: 'calm', M1: 'calm', M2: 'calm', C1: 'neutral', C2: 'neutral', C3: 'neutral', D: 'closed', J: 'neutral' };
  /* ---------- init ---------- */
  var init = function (imgs, canvas) {
    renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, preserveDrawingBuffer: true, alpha: false });
    renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.autoClear = false; renderer.setClearColor(0x05070a, 1);
    plateScene = new T.Scene(); frontScene = new T.Scene(); scene = new T.Scene();
    plateCam = new T.OrthographicCamera(-1, 1, PH / 2, -PH / 2, -10, 10);
    cam = new T.PerspectiveCamera(50, W / H, 0.1, 200); cam.position.set(0, 1.5, 0);
    var addPlate = function (n, src) {
      var tex = new T.Texture(src); tex.needsUpdate = true; tex.colorSpace = T.NoColorSpace; tex.minFilter = T.LinearFilter; tex.generateMipmaps = false;
      var m = new T.Mesh(new T.PlaneGeometry(PW, PH), plateMat(tex)); m.visible = false; plateScene.add(m); plates[n] = m;
    };
    ['street', 'roof', 'building', 'police', 'corridor', 'st_main', 'st_side', 'st_right', 'st_low', 'st_high', 'st_close', 'st_facade'].forEach(function (n) { addPlate(n, imgs[n]); });
    /* heavily blurred copies (close-up backgrounds): half-res canvas + canvas blur */
    ['st_close', 'st_facade', 'st_low', 'st_side'].forEach(function (n) {
      var c = document.createElement('canvas'); c.width = 384; c.height = 672; var x = c.getContext('2d'); x.filter = 'blur(9px)'; x.drawImage(imgs[n], -20, -20, 424, 712); x.filter = 'none'; addPlate(n + '_b', c);
    });
    /* procedural fog void */
    voidG = new T.Group(); voidG.visible = false; plateScene.add(voidG);
    var bgM = new T.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { alpha: { value: 1 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform float alpha; varying vec2 vUv; void main(){ vec3 top=vec3(.22,.29,.36), mid=vec3(.15,.2,.26), bot=vec3(.05,.07,.1); vec3 c=mix(bot,mid,smoothstep(0.,.5,vUv.y)); c=mix(c,top,smoothstep(.45,1.,vUv.y)); float v=distance(vUv,vec2(.5,.45)); c*=1.2-v*.7; c+=vec3(.05,.07,.09)*smoothstep(.15,.4,vUv.y)*(1.-smoothstep(.4,.62,vUv.y)); gl_FragColor=vec4(c,alpha); }' });
    voidG.bg = new T.Mesh(new T.PlaneGeometry(2.6, 4.2), bgM); voidG.add(voidG.bg);
    var sc = document.createElement('canvas'); sc.width = 128; sc.height = 256; var sx = sc.getContext('2d'), g = sx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(0.6, 'rgba(255,255,255,.25)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    sx.fillStyle = g; sx.beginPath(); sx.moveTo(40, 0); sx.lineTo(88, 0); sx.lineTo(128, 256); sx.lineTo(0, 256); sx.fill();
    var gh = sx.createLinearGradient(0, 0, 128, 0); gh.addColorStop(0, 'rgba(0,0,0,1)'); gh.addColorStop(0.3, 'rgba(0,0,0,0)'); gh.addColorStop(0.7, 'rgba(0,0,0,0)'); gh.addColorStop(1, 'rgba(0,0,0,1)');
    sx.globalCompositeOperation = 'destination-out'; sx.fillStyle = gh; sx.fillRect(0, 0, 128, 256);
    voidG.shaft = new T.Mesh(new T.PlaneGeometry(1.5, 3.8), new T.MeshBasicMaterial({ map: new T.CanvasTexture(sc), color: 0xb4cce0, transparent: true, opacity: 0.3, blending: T.AdditiveBlending, depthWrite: false, depthTest: false }));
    voidG.shaft.position.set(0.35, 0.5, 0); voidG.shaft.rotation.z = -0.12; voidG.add(voidG.shaft);
    voidG.fogL = [];
    [[1, 0.2, '#93aabd', 0.26, 2.2, 1.0], [2, 0.12, '#5d7184', 0.3, 3.0, 1.5], [3, -0.08, '#b0c4d6', 0.14, 1.6, 2.1], [4, 0.05, '#3d4b5a', 0.3, 3.4, 2.6]].forEach(function (c, i) {
      var tex = mkFogTex(c[0] * 17, 0); tex.repeat.set(c[4] * 0.8, c[4] * 1.4);
      var m = new T.Mesh(new T.PlaneGeometry(2.8, 4.6), new T.MeshBasicMaterial({ map: tex, color: new T.Color(c[2]), transparent: true, opacity: c[3], depthWrite: false, depthTest: false }));
      m.position.z = 0.01 * i; voidG.add(m); voidG.fogL.push({ m: m, tex: tex, sp: c[1], base: c[3], i: i, ph: c[5] });
    });
    var gt = R.getGlow(), dr = U.rng(5);
    for (var i = 0; i < 70; i++) {
      var s = new T.Sprite(new T.SpriteMaterial({ map: gt, color: 0xb9d0e6, transparent: true, blending: T.AdditiveBlending, depthWrite: false, depthTest: false, opacity: 0.4 }));
      voidG.add(s); dust.push({ s: s, x: dr(), y: dr(), z: dr(), sp: 0.01 + dr() * 0.03, sz: 0.008 + dr() * 0.02, ph: dr() * 6.28 });
    }
    /* front fog (after the figures) */
    var ft = mkFogTex(91, 0); ft.repeat.set(2.4, 0.7);
    var fm = new T.Mesh(new T.PlaneGeometry(2.8, 1.5), new T.MeshBasicMaterial({ map: ft, color: new T.Color('#5a6e82'), transparent: true, opacity: 0.0, depthWrite: false, depthTest: false }));
    fm.position.set(0, -1.15, 0); frontScene.add(fm); frontScene.fm = fm; frontScene.ft = ft;
    /* lights */
    lights.hemi = new T.HemisphereLight(0x9fc0d8, 0x2a2a30, 1.0); scene.add(lights.hemi);
    lights.key = new T.DirectionalLight(0xffe6c8, 1.3); lights.key.position.set(0.5, 1.0, 1.4); scene.add(lights.key);
    lights.rim = new T.DirectionalLight(0x78a8ff, 2.2); lights.rim.position.set(-0.6, 0.5, -1.0); scene.add(lights.rim);
    lights.red = new T.PointLight(0xff2a2a, 0, 14, 2); lights.red.position.set(-3, 2, -3); scene.add(lights.red);
    lights.blue = new T.PointLight(0x2a5aff, 0, 14, 2); lights.blue.position.set(3, 2, -3); scene.add(lights.blue);
    /* cast */
    var mkc = function (id, role, seed, scale, o) { o = o || {}; o.seed = seed; o.scale = scale; var f = R.make(role, o); f.id = id; scene.add(f.group); cast[id] = f; return f; };
    mkc('W', 'witness', 1); mkc('P1', 'police', 2, 1, { radio: true, skin: '#d2a37e' }); mkc('P2', 'police', 3, 1, { notepad: true, skin: '#e0b896', hairCol: '#14100d' }); mkc('M1', 'medic', 4, 1, { skin: '#c08c66' }); mkc('M2', 'medic', 5, 0.97, { skin: '#e6bd9c', female: true, hair: 'ponytail', hairCol: '#3a2418', lip: '#c45a60' });
    mkc('C1', 'woman', 6); mkc('C2', 'oldman', 7, 1.03); mkc('C3', 'caller', 8, 0.97); mkc('D', 'deceased', 9); mkc('J', 'passer', 10);
    cast.J.mTorso.color.set('#59616b'); cast.W.plant = true;
    /* shroud cloth + phone */
    ripples = null; cloth = CLOTH.make(scene); cloth.mesh.visible = false; phone = PHONE.make(); phone.g.visible = false; scene.add(phone.g);
    /* death + smoke */
    death = R.makeDeath(); scene.add(death.group);
    venom = { g: new T.Group(), sp: [], st: [] }; scene.add(venom.g);
    var vgeo = new T.SphereGeometry(1, 10, 8), vmat = new T.MeshStandardMaterial({ color: 0x07030c, roughness: 0.14, metalness: 0.45, emissive: new T.Color(0x2a0c55), emissiveIntensity: 0.38 });
    for (var vj = 0; vj < VN_T; vj++) for (var vk = 0; vk < VN_K; vk++) { var vm = new T.Mesh(vgeo, vmat); vm.visible = false; venom.g.add(vm); venom.sp.push(vm); }
    var sgeo = new T.CircleGeometry(1, 16);
    for (var vs = 0; vs < 26; vs++) { var sm2 = new T.Mesh(sgeo, new T.MeshBasicMaterial({ color: 0x030105, transparent: true, opacity: 0, depthWrite: false })); sm2.rotation.x = -Math.PI / 2; sm2.position.y = 0.007; sm2.visible = false; venom.g.add(sm2); venom.st.push(sm2); }
    var st = document.createElement('canvas'); st.width = st.height = 64; var sx2 = st.getContext('2d'), sg = sx2.createRadialGradient(32, 32, 0, 32, 32, 32);
    sg.addColorStop(0, 'rgba(255,255,255,.9)'); sg.addColorStop(0.5, 'rgba(255,255,255,.35)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); sx2.fillStyle = sg; sx2.fillRect(0, 0, 64, 64);
    var stex = new T.CanvasTexture(st);
    for (var k = 0; k < 34; k++) { var s2 = new T.Sprite(new T.SpriteMaterial({ map: stex, color: 0x1a2330, transparent: true, depthWrite: false, opacity: 0 })); scene.add(s2); smoke.push({ s: s2, k: k }); }
  };

  /* ---------- plate placement ---------- */
  var fitPlate = function (name, hy, zoom, px) {
    var vh = VH[name], s = 1, py = 0;
    for (var i = 0; i < 4; i++) { py = 960 + (vh - 0.5) * 1920 * s - hy * 1920; s = Math.max(1, (960 + Math.abs(py)) / 960) * 1.01; }
    s *= (zoom || 1); py = 960 + (vh - 0.5) * 1920 * s - hy * 1920; return { s: s, px: px || 0, py: py, rot: 0 };
  };
  var setPlate = function (name, xf, alpha, sat, dim, tint) {
    var m = plates[name]; if (!m) return; m.visible = alpha > 0.002; if (!m.visible) return;
    m.scale.setScalar(xf.s); m.position.set(-(xf.px || 0) / 540, (xf.py || 0) / 540, 0); m.rotation.z = xf.rot || 0;
    var u = m.material.uniforms; u.alpha.value = alpha; u.sat.value = sat; u.dim.value = dim; u.tint.value.set(tint ? tint[0] : 1, tint ? tint[1] : 1, tint ? tint[2] : 1);
  };
  var imgToScreen = function (xf, u, v) { return [540 + (u - 0.5) * 1097 * xf.s - xf.px, 960 + (v - 0.5) * 1920 * xf.s - xf.py]; };

  /* ---------- camera ---------- */
  var HY = 0.545;
  var camMid = function () { return { pos: [0.1, 1.35, 0.1], tgt: [0.1, 1.35, -8], fov: 60, hy: HY, zoom: 1.0 }; };    /* THE middle frame: identical in 2d, 2i and 4 */
  var applyCam = function (c) {
    cam.fov = c.fov; cam.aspect = W / H; cam.position.set(c.pos[0], c.pos[1], c.pos[2]);
    cam.up.set(Math.sin(c.roll || 0), Math.cos(c.roll || 0), 0); cam.lookAt(c.tgt[0], c.tgt[1], c.tgt[2]);
    cam.updateProjectionMatrix(); cam.projectionMatrix.elements[9] = 2 * c.hy - 1; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld(true);
  };
  var project = function (v) { tmp2.copy(v).project(cam); return [(tmp2.x * 0.5 + 0.5) * W, (1 - (tmp2.y * 0.5 + 0.5)) * H]; };

  /* ---------- Death ---------- */
  var DT = TL.D;
  var deathPath = function (t) {
    if (t >= DT.approach[0] && t < DT.pass[0]) { var q = ramp(t, DT.approach[0], DT.pass[0], E.cruise), qs = q * q * (3 - 2 * q); return { x: U.lerp(0.6, DT.x0, qs), z: U.lerp(-24, DT.z, Math.pow(q, 0.8)), vis: 1, a: ramp(t, DT.approach[0], 46.5), dir: 0.15 * (1 - q) - 1.2 * qs, sc: 1 }; }
    if (t >= DT.pass[0] && t < DT.pass[1] + 0.3) { var q2 = ramp(t, DT.pass[0], DT.pass[1], E.cruise); return { x: U.lerp(DT.x0, DT.x1, q2), z: DT.z + 0.15 * Math.sin(q2 * 9), vis: 1, a: 1 - ramp(t, DT.pass[1], DT.pass[1] + 0.3), dir: -1.5, sc: 1 }; }
    if (t >= TL.T.pass[0] && t < TL.T.pass[1]) {
      var P = DT.passes, best = 9; for (var i = 0; i < 3; i++) if (Math.abs(t - P[i]) < Math.abs(best)) best = t - P[i];
      if (Math.abs(best) > 1.7) return { vis: 0 };
      return { x: best * 3.0, z: -6.2, vis: 1, a: 1, dir: Math.PI / 2 - 0.2, sc: 1 };
    }
    if (t >= DT.ghost[0] && t < DT.ghost[1]) { var q3 = ramp(t, DT.ghost[0], DT.ghost[1], E.glide); return { x: U.lerp(0.5, 4.0, q3), z: U.lerp(-3.4, -30, q3), vis: 1, a: 0.55 * (1 - ramp(t, DT.ghost[1] - 1.8, DT.ghost[1])) * ramp(t, DT.ghost[0], DT.ghost[0] + 1.0), dir: Math.PI + 0.3, sc: 1 }; }
    return { vis: 0 };
  };
  var smokeRange = function (t) { return (t >= DT.approach[0] && t < DT.pass[1] + 0.4) || (t >= DT.ghost[0] && t < DT.ghost[1]); };

  /* ---------- shared layout of the street world (2d, 2f, 2i, void, 4): x, z, heading ---------- */
  var LAY = { W: [-1.0, -4.4, 1.0], C1: [-1.6, -5.4, 0.5], C3: [1.15, -4.3, -0.55], C2: [1.95, -7.4, -0.6], P1: [0.1, -6.2, -0.3], P2: [0.9, -6.5, -0.5], M1: [-0.7, -7.4, 0.1], M2: [-0.05, -7.7, 0.0] };
  var BODY = { x: 0.75, z: -5.5 }, TOPV = /top=1/.test(location.search);

  /* ---------- the layout of everything at time t ---------- */
  var render = function (t) {
    var Tm = TL.T, PT = TL.P, info = { t: t, body: null, lights: 0, flash: 0, black: 0, heads: {}, blurs: [], censorA: 1, shake: 0, voidMix: 0, pool: null };
    var inT = function (k) { return t >= Tm[k][0] && t < Tm[k][1]; }, loc = function (k) { return t - Tm[k][0]; }, prog = function (k) { return U.clamp((t - Tm[k][0]) / (Tm[k][1] - Tm[k][0]), 0, 1); };
    var ids = ['W', 'P1', 'P2', 'M1', 'M2', 'C1', 'C2', 'C3', 'D', 'J'];
    ids.forEach(function (id) { var g = cast[id]; show(g, false); g.soul.visible = false; g.soulCol = null; g.lg = g.rg = null; g.fs = FACE.state(ROLE_FACE[id]); if (g.lodHi) { g.face.setLOD(false); g.lodHi = false; } });
    ids.forEach(function (id) { cast[id].arm.l.wr.scale.setScalar(1); cast[id].arm.r.wr.scale.setScalar(1); }); death.group.visible = false; phone.g.visible = false; phone.g.scale.setScalar(1); cloth.mesh.visible = false; if (ripples) ripples.forEach(function (r) { r.visible = false; });
    cast.J.spine.visible = true; cast.J.hips.children[0].visible = true; cast.J.root.rotation.set(0, 0, 0);
    var hi = function (f) { if (!f.lodHi) { f.face.setLOD(true); f.lodHi = true; } };
    var shot = ''; for (var sk in Tm) if (inT(sk)) shot = sk; if (!shot) shot = 'end';
    var D = cast.D;

    /* ---- tones: void / explanation world ---- */
    var vm = t < Tm.voidA[0] ? 0 : t < 46.2 ? ramp(t, Tm.voidA[0], 46.2, E.softInOut) : t < Tm.voidB[1] ? 1 : t < Tm.voidB[1] + 0.7 ? 1 - ramp(t, Tm.voidB[1], Tm.voidB[1] + 0.7, E.softInOut) : 0;
    var expl = t < Tm.voidA[0] ? 0 : t < Tm.ret[0] ? ramp(t, Tm.voidA[0], 46.2, E.softInOut) : t < Tm.ret[0] + 1.2 ? 1 - ramp(t, Tm.ret[0], Tm.ret[0] + 1.2, E.softInOut) : t < Tm.end[0] ? 0 : ramp(t, Tm.end[0], Tm.end[0] + 1.5);
    var isPass = inT('pass'), sil = expl * (isPass ? 0.5 : 0.9), END = t >= Tm.end[0]; info.voidMix = vm;

    /* ---- helpers ---- */
    var breath = function (f, tt) { return Math.sin(tt * 1.9 + f.seed) * 0.012; };
    var finish = function (f, p, tr, tt) { if (f === cast.W) p.hk = 0.06; var q = R.tremble(p, tt, tr || 0, f.seed); R.apply(f, q, tt); R.setTone(f, sil); };
    var idle = function (f, tt, extra) { var p = R.pose(extra || {}); p.ry += breath(f, tt); p.lean += Math.sin(tt * 1.9 + f.seed) * 0.01; return p; };
    var setF = function (f, name, over) { f.fs = FACE.state(name, over); };
    var talkF = function (f, name, text, t0, rate, ps, over) { f.fs = FACE.talk(FACE.state(name, over), t, text, t0, rate, ps); };
    var gaze = function (tt, seed, per, amp) { var k = Math.floor(tt / per), a = U.hash(k * 1.7 + seed), b = U.hash(k * 2.3 + seed + 5), a0 = U.hash((k - 1) * 1.7 + seed), b0 = U.hash((k - 1) * 2.3 + seed + 5), e = E.softLand(U.clamp((tt - k * per) / 0.1, 0, 1)); return { lookX: U.lerp((a0 - 0.5) * amp, (a - 0.5) * amp, e), lookY: U.lerp((b0 - 0.5) * amp * 0.5, (b - 0.5) * amp * 0.5, e) }; };
    var setSoul = function (f, on, amp, tt, prox) {
      f.soul.visible = !!on; if (!on) return; prox = prox || 0;
      var j = amp * 0.12, sd = f.seed * 5;
      f.soul.position.set(U.wob(tt, sd + 1, 2.4) * j, 0.12 + U.wob(tt, sd + 2, 2.4) * j, 0.06 + U.wob(tt, sd + 3, 2.4) * j * 0.5);
      var fl = 1 + amp * 0.6 * U.wob(tt, sd + 4, 3.0), g = 0.4 * fl;
      f.glow.scale.set(g, g, 1); if (!f.soulCol) f.glow.material.color.setRGB(1, 0.78 + (1 - amp) * 0.17, 0.5 + (1 - amp) * 0.4); f.orb.scale.setScalar(0.8 + 0.3 * fl * 0.5);
      var ph = (tt * 1.7 + f.seed * 0.37) % 1, ra = prox * (1 - ph) * 0.6; f.ring.material.opacity = ra; f.ring.scale.setScalar(0.12 + ph * 0.75); f.ring.visible = ra > 0.01;
    };
    /* civilians: double thump (1 -> 1.7 -> 1.1 -> 1.5 -> 1) with a ring each, colour gold -> icy blue -> violet-red by closeness of Death. Police / medics: steady gold. */
    var soulFX = function (f, tt, civ) {
      if (!civ) { setSoul(f, true, 0.3, tt, 0); return; }
      var c = TL.soulClose(civ, tt), per = TL.S.period, rel = tt - TL.soulTp(civ), n = Math.floor(rel / per), ph = rel - n * per, sd = f.seed * 5;
      var th = function (x, w) { var u = (ph - x) / w; return u > 0 && u < 1 ? Math.sin(u * Math.PI) : 0; };
      var b = (c > 0.2 ? 1 : 0) * (th(0, 0.2) + 0.75 * th(0.3, 0.2)), amp = 0.25 + 0.75 * c;
      setSoul(f, true, amp, tt, 0);
      var ck = U.clamp(c + 0.06 * U.wob(tt, sd + 9, 3.5) * c, 0, 1), col = new T.Color();
      if (ck < 0.5) col.set('#ffe6a8').lerp(new T.Color('#9fd8ff'), ck / 0.5); else col.set('#9fd8ff').lerp(new T.Color('#c04a8a'), (ck - 0.5) / 0.5);
      R.setSoulColor(f, col);
      var gs = 0.4 + 0.3 * c + 0.35 * c * b; f.glow.scale.set(gs, gs, 1); f.orb.scale.setScalar(0.85 + 0.2 * c + 0.65 * c * b);
      var u1 = ph < 0.3 ? ph / 0.55 : (ph - 0.3) / 0.55, rA = c > 0.2 ? 0.8 * c * Math.max(0, 1 - u1) * (ph < 0.3 + 0.55 ? 1 : 0) : 0;
      f.ring.visible = rA > 0.01; f.ring.material.opacity = rA; f.ring.scale.setScalar(0.12 + Math.min(1, u1) * 0.8);
      f.ring.material.color.copy(col).lerp(new T.Color(1, 1, 1), 0.3);
    };
    var wp = function (o, x, y, z) { return o.localToWorld(new T.Vector3(x, y, z)); };
    var upd = function (f, p) { R.apply(f, p); f.root.updateWorldMatrix(true, true); };
    var speakAt = function (who) { var B = TL.bubbles; for (var i = 0; i < B.length; i++) if (B[i].who === who && t >= B[i].t0 + 0.05 && t < B[i].t1) return B[i]; return null; };

    /* ---- poses ---- */
    var witnessShout = R.pose({ lean: 0.08, hx: -0.12, rsx: 1.35, rel: 0.1, rsz: 0.1, lsx: 0.5, lel: 1.4, lsz: 0.25 });
    var witnessHands = R.pose({ lean: 0.05, hx: 0.12, lsx: 0.95, lel: 1.55, lsz: 0.1, rsx: 0.95, rel: 1.55, rsz: 0.1, lkn: 0.25, rkn: 0.2, lhx: 0.05, rhx: 0.05, lgrip: 0.5, rgrip: 0.5 });
    var witnessLow = R.pose({ lean: 0.07, hx: 0.25, lsx: 0.35, lel: 1.1, lsz: 0.05, rsx: 0.35, rel: 1.1, rsz: 0.05, lkn: 0.22, rkn: 0.18, lgrip: 0.6, rgrip: 0.6 });
    var witnessStand = R.pose({ lean: 0.05, hx: 0.18, lsx: 0.25, lel: 0.8, rsx: 0.2, rel: 0.7, lkn: 0.2, rkn: 0.15, lgrip: 0.5, rgrip: 0.5 });
    var cd;                                               /* camera description of this frame */
    var plateList = [];
    var f, p;

    /* ===== body, pool, bystanders shared by the wide shots ===== */
    var putBody = function () {
      show(D, 1); D.shadow.visible = true; place(D, BODY.x, BODY.z, Math.PI / 2, 0.13); D.root.rotation.set(-Math.PI / 2, Math.PI / 2, 0); D.root.rotation.order = 'YXZ';
      var dpose = R.pose({ lsx: 0, lsz: 0.35, rsx: 0.1, rsz: 0.25, lhz: 0.12, rhz: 0.1, hx: 0.0, hy: 0.35, lel: 0.2, rel: 0.1 }); D.fs = FACE.state('closed'); R.apply(D, dpose, 0); R.setTone(D, 0);
      D.shadowHolder.position.set(-0.85, 0, 0); D.shadow.scale.set(1.9, 0.9, 1); D.root.updateWorldMatrix(true, true);
      D.hips.getWorldPosition(tmp2); info.bodyW = [tmp2.x, tmp2.y, tmp2.z]; info.body = project(tmp2);
      info.pool = { cx: BODY.x - 0.95, cz: BODY.z + 0.05, r: K(t, [[11.5, 0.07], [12.1, 0.24], [20, 0.36], [31, 0.42], [44, 0.46], [78, 0.52]], E.cruise) };
    };
    var standW = function (fs) { f = cast.W; show(f, 1); place(f, LAY.W[0], LAY.W[1], LAY.W[2]); return f; };
    var bystanders = function (mode) {
      /* woman: hand over mouth (shock); old man: frozen; caller: looks, then phone */
      var C1 = cast.C1, C2 = cast.C2, C3 = cast.C3, pc, mouthT;
      show(C1, 1); place(C1, LAY.C1[0], LAY.C1[1], LAY.C1[2]);
      pc = idle(C1, t, { lean: 0.03, hx: 0.12, hy: 0.15, lsx: 0.1, lel: 0.3, rgrip: 0.95 }); mouthT = wp(C1.head, -0.0, 0.13 - 0.07, 0.15); R.apply(C1, pc); C1.head.updateWorldMatrix(true, false); mouthT = wp(C1.head, -0.02, 0.06, 0.19); R.reach(C1, 'r', pc, mouthT); finish(C1, pc, 0.25, t);
      setF(C1, 'shock', { open: 0.15, round: 0.3, lookY: -0.12, lookX: 0.2, pupil: 0.4 });
      show(C2, 1); place(C2, LAY.C2[0], LAY.C2[1], LAY.C2[2]); finish(C2, idle(C2, t, { lean: 0.02, hx: 0.05, hy: 0.1, lsx: 0.05, rsx: 0.05 }), 0, t); setF(C2, FACE.mix('neutral', 'shock', 0.6), { lookX: 0.15, lookY: -0.1 });
      show(C3, 1); place(C3, LAY.C3[0], LAY.C3[1], LAY.C3[2]); pc = idle(C3, t, { hx: 0.15, hy: -0.2, lsx: 0.1, lel: 0.3, rsx: 0.1, rel: 0.3 });
      if (mode === 'phone') { var u = ramp(t, 14.6, 15.6, E.softLand); pc.rsx = U.lerp(0.1, 0.9, u); pc.rel = U.lerp(0.3, 1.9, u); pc.hy = U.lerp(-0.2, -0.3, u); }
      finish(C3, pc, 0, t); setF(C3, 'worried', { lookX: -0.25, lookY: -0.12 });
    };

    /* ================================ HOOK ================================ */
    if (shot === 'hook') {
      var h = prog('hook');
      cd = { pos: [0.0, 1.7, 0.0], tgt: [0.0, 1.6, -1.5], fov: 30, hy: 0.58, roll: 0.012 * Math.sin(t * 0.6) };
      plateList.push(['st_close_b', fitPlate('st_close_b', 0.6, 1.3 + 0.1 * h, 20 * Math.sin(t * 0.3)), 1, 0.85, 0.7]);
      f = cast.W; show(f, 1); hi(f); place(f, 0.0, -U.lerp(1.9, 1.22, E.softInOut(h)), 0.14 * Math.sin(t * 0.55));
      p = idle(f, t, R.mix(witnessHands, R.pose({ lean: 0.05, hx: 0.04 }), 0.7)); p.hx += 0.04 * Math.sin(t * 0.9); finish(f, p, 1.1 + 0.2 * Math.sin(t * 1.3), t);
      var gz = gaze(t, 3.3, 0.5, 0.8); setF(f, 'fear', { quiver: 0.12 + 0.08 * Math.sin(t * 2.1), lookX: gz.lookX, lookY: gz.lookY, sweat: 0.4 + 0.6 * h, tear: 0 });
      p.hk = 0.06; R.apply(f, R.tremble(p, t, 1.1 + 0.2 * Math.sin(t * 1.3), f.seed), t);
    }
    /* ================================ 2a roof POV ================================ */
    else if (shot === 'roof') {
      var lr = loc('roof'), qr = lr / 2.5, jz = U.lerp(-0.95, -1.5, ramp(lr, 0.2, 2.3, E.cruise));
      cd = { pos: [0, 1.85, jz + 0.8], tgt: [0, 0.05, jz - 1.0], fov: U.lerp(64, 50, E.softInOut(qr)), hy: 0.5, roll: 0.07 * Math.sin(qr * 6.5) + 0.06 * qr, zoom: 1.0 + 0.25 * qr };
      plateList.push(['roof', { s: 1.04 + 0.7 * E.softInOut(qr), px: 0, py: -60 * qr, rot: cd.roll }, 1, 1, 0.95]);
      info.shoes = { step: ramp(lr, 0.4, 2.3, E.cruise), q: qr };
    }
    /* ================================ 2b fall + 2c impact ================================ */
    else if (shot === 'fall' || shot === 'flash') {
      cd = { pos: [0, 1.6, 0], tgt: [0, 1.6, -10], fov: 40, hy: 0.5 };
      var q2 = ramp(t, Tm.fall[0], Tm.fall[1], E.softInOut), bf = { s: 1.5, px: 270, py: U.lerp(-463, -252, q2), rot: 0 }; plateList.push(['building', bf, 1, 1, 0.95]); pov = bf;
      if (shot === 'fall') {
        f = cast.J; show(f, 1); f.shadow.visible = false; var tt = t - Tm.fall[0], g = Math.pow(tt / 2.0, 1.9);
        var sp = imgToScreen(pov, 0.855 + 0.02 * g, U.lerp(0.105, 0.6, g)), pos = screenToWorld(sp[0], sp[1], 27.5, new T.Vector3()); info.fall = { x: sp[0], y: sp[1], len: 50 + 260 * g };
        var spin = tt * 4.2 + 1.5 * g;
        f.group.position.set(0, 0, 0); f.root.rotation.set(spin * 0.8, 0.4, spin * 0.35); tmp2.set(0, -0.95, 0).applyEuler(f.root.rotation).add(pos); f.root.position.copy(tmp2);
        var fl = R.pose({ lsx: 2.4 + Math.sin(t * 17) * 0.5, rsx: 2.2 + Math.sin(t * 19) * 0.5, lsz: 0.9, rsz: 0.9, lhx: 0.5 + Math.sin(t * 13) * 0.4, rhx: -0.2 + Math.sin(t * 15) * 0.4, lkn: 0.9, rkn: 0.6, lean: 0.3 });
        f.fs = FACE.state('shock', { open: 0.9, lookY: 0.2 }); R.apply(f, fl, t); R.setTone(f, 0);
      }
    }
    /* ================================ 2d WIDE (the street, st_main) ================================ */
    else if (shot === 'wide') {
      var pw = prog('wide'); cd = camMid(); cd.pos = [0.1 + 0.03 * Math.sin(t * 0.7), 1.35, 0.1]; plateList.push(['st_main', fitPlate('st_main', HY, 1.0), 1, 1, 0.95]);
      putBody();
      f = standW(); p = idle(f, t, witnessLow); finish(f, p, K(t, [[11.5, 0.3], [15, 0.9]], E.cruise), t); setF(f, 'fear', { quiver: 0.2, lookX: -0.3, lookY: -0.2, sweat: 0.5 });
      bystanders('phone');
    }
    /* ================================ 2e-1 PHONE screen insert ================================ */
    else if (shot === 'phone') {
      var C3 = cast.C3; show(C3, 1); place(C3, 0, -1.15, 0.0); p = idle(C3, t, { hx: 0.28, lean: 0.04, rsz: 0.1, lsz: 0.1, lgrip: 0.55 });
      upd(C3, p); var chest = wp(C3.chest, -0.02, 0.1, 0.26), pulse = 0;
      PT.taps.concat([PT.call]).forEach(function (tp) { var d = t - tp; if (d > -0.12 && d < 0.2) pulse = Math.max(pulse, d < 0 ? (d + 0.12) / 0.12 : 1 - d / 0.2); });
      var ppos = chest.clone(); ppos.x += 0.012 * Math.sin(t * 1.7); ppos.y += 0.006 * Math.sin(t * 2.3) - 0.004 * pulse - 0.02;
      var PS = 1.4, campos = new T.Vector3(ppos.x - 0.62, ppos.y + 0.52, ppos.z - 0.62);
      cd = { pos: [campos.x + 0.004 * Math.sin(t * 1.1), campos.y, campos.z], tgt: [ppos.x - 0.02, ppos.y - 0.015, ppos.z], fov: 24, hy: 0.5, roll: 0.02 * Math.sin(t * 0.8) };
      plateList.push(['st_close_b', fitPlate('st_close_b', 0.6, 1.5, -40 * Math.sin(t * 0.4)), 1, 0.8, 0.6]);
      phone.g.visible = true; phone.g.parent && phone.g.parent.remove(phone.g); scene.add(phone.g); phone.g.scale.setScalar(PS); phone.g.position.copy(ppos); phone.g.lookAt(campos.x, campos.y, campos.z); phone.g.rotation.z += 0.04; phone.g.updateMatrixWorld(true); var pn = phone.g.localToWorld(new T.Vector3(0, 0, 1)).sub(phone.g.localToWorld(new T.Vector3(0, 0, 0))).normalize();
      /* left hand cradles from below/behind with fingers along the sides, right thumb/index taps the keys */
      var KP = { 1: [70, 230], 0: [180, 530], 3: [290, 230] }, tapK = [1, 0, 3], tgtL = null, tipW = 0.074 - 0.007, tipH = 0.152 - 0.01;
      var kl = function (k, lift) { return phone.g.localToWorld(new T.Vector3((KP[k][0] / 360 - 0.5) * tipW, (0.5 - KP[k][1] / 740) * tipH, 0.012 + lift)); };
      var tipPos = kl(1, 0.05), ti; for (ti = 0; ti < 3; ti++) { var a0 = ti ? PT.taps[ti - 1] + 0.2 : PT.taps[0] - 0.7, a1 = PT.taps[ti], dd = t - a1;
        if (t > a0 - 0.0 && t <= a1 + 0.2) { var lf = dd < 0 ? 0.05 * (1 - ramp(t, a1 - 0.2, a1, E.softInOut)) : 0.05 * ramp(t, a1, a1 + 0.2, E.softInOut); var k0 = ti ? kl(tapK[ti - 1], 0.05) : kl(1, 0.09), k1 = kl(tapK[ti], lf), mv = ramp(t, a0, a1 - 0.2, E.softInOut); tipPos = dd > -0.2 ? k1 : k0.lerp(kl(tapK[ti], 0.05), mv); } }
      if (t > PT.taps[2] + 0.2) tipPos = kl(3, 0.05 + 0.06 * ramp(t, PT.taps[2] + 0.2, PT.taps[2] + 0.6, E.softInOut)); if (t > PT.call - 0.1) tipPos = phone.g.localToWorld(new T.Vector3(0, -0.062, 0.05)).lerp(tipPos, 0.0);
      R.reach(C3, 'r', p, tipPos.clone().add(new T.Vector3(0.005, -0.05, 0).addScaledVector(pn, 0.045))); R.reach(C3, 'l', p, phone.g.localToWorld(new T.Vector3(-0.062, -0.078, -0.045))); p.lgrip = 0.55; p.rgrip = 0.9;
      finish(C3, p, 0, t); setF(C3, 'worried', { lookY: -0.3 }); C3.arm.r.wr.scale.setScalar(0.72); var hr = C3.hand.r; hr.f1[0].rotation.z = -hr.s * 0.12; hr.f2[0].rotation.z = -hr.s * 0.1; 
      PHONE.draw(phone, t); phone.glow.material.opacity = 0.15;
    }
    /* ================================ 2e-2 EAR (st_side, medium) ================================ */
    else if (shot === 'ear') {
      var C3b = cast.C3; show(C3b, 1); place(C3b, 0.0, -2.5, 0.75); cd = { pos: [0.25, 1.4, 0.0], tgt: [-0.02, 1.3, -2.5], fov: 36, hy: 0.5, roll: 0.01 * Math.sin(t * 0.5) };
      plateList.push(['st_side', fitPlate('st_side', 0.5, 1.2, 0), 1, 0.9, 0.8]);
      var lift = ramp(t, Tm.ear[0] + 0.05, Tm.ear[0] + 0.7, E.softInOut);
      p = idle(C3b, t, { hx: 0.0, hz: -0.1 * lift, lean: 0.03, lsx: 0.12, lel: 0.5, lsz: 0.15, lgrip: 0.3 }); p.lsx += 0.12 * Math.sin(t * 3.1) * lift; p.hy = -0.1 * lift;
      upd(C3b, p); var chestP = wp(C3b.chest, -0.02, 0.1, 0.26), earP = wp(C3b.head, -0.19, 0.125, -0.005), earH = wp(C3b.head, -0.24, 0.115, -0.015), chestH = wp(C3b.chest, -0.03, 0.04, 0.22);
      var tpos = chestP.clone().lerp(earP, lift), hand = chestH.clone().lerp(earH, lift);
      R.reach(C3b, 'r', p, hand); p.rgrip = 0.7; finish(C3b, p, 0, t);
      /* re-evaluate the ear with the final head pose */
      C3b.head.updateWorldMatrix(true, false); earP = wp(C3b.head, -0.19, 0.125, -0.005); tpos = chestP.clone().lerp(earP, lift);
      var lookT = new T.Vector3(cd.pos[0], cd.pos[1], cd.pos[2]).lerp(wp(C3b.head, 0, 0.13, 0), lift);
      phone.g.visible = true; phone.g.position.copy(tpos); phone.g.lookAt(lookT); PHONE.draw(phone, 99); phone.glow.material.opacity = 0.0;
      talkF(C3b, 'worried', TL.captions[0].text, TL.captions[0].t0 + 0.15, 9.5, 0.5, { browIn: 0.7, open: 0.2 });
      var gz2 = gaze(t, 8.1, 0.9, 0.3); C3b.fs.lookX = gz2.lookX - 0.1; C3b.fs.lookY = gz2.lookY - 0.1;
      R.apply(C3b, R.tremble(p, t, 0, C3b.seed), t);
    }
    /* ================================ 2f ARRIVE (st_high) ================================ */
    else if (shot === 'arrive') {
      var pa = prog('arrive'); cd = { pos: [0.1, 1.95, 0.5 - 0.15 * pa], tgt: [0.1, 1.95, -8], fov: 55, hy: 0.6, zoom: 1.0 }; plateList.push(['st_high', fitPlate('st_high', 0.6, 1.02 + 0.03 * pa), 1, 1, 0.95]);
      putBody(); f = standW(); finish(f, idle(f, t, witnessHands), 1.0, t); setF(f, 'fear', { quiver: 0.2, lookX: 0.3 });
      bystanders('idle');
      var u1 = ramp(t, Tm.arrive[0], Tm.arrive[1] - 0.3, E.softInOut), u2 = ramp(t, Tm.arrive[0] + 0.3, Tm.arrive[1], E.softInOut), wk = function (u) { return 0.85 * Math.min(1, (1 - u) * 6); };
      f = cast.P1; show(f, 1); place(f, U.lerp(-0.3, LAY.P1[0], u1), U.lerp(-12.5, LAY.P1[1], u1), U.lerp(0.0, LAY.P1[2], u1)); p = idle(f, t, { lsx: 0.1, lel: 0.3, rsx: 0.1, rel: 0.3 }); if (u1 < 1) p = R.walk(p, t * 1.7, wk(u1)); finish(f, p, 0, t);
      f = cast.P2; show(f, 1); place(f, U.lerp(0.5, LAY.P2[0], u1), U.lerp(-13.2, LAY.P2[1], u1), U.lerp(0.0, LAY.P2[2], u1)); p = idle(f, t, { lsx: 0.1, lel: 0.3, rsx: 0.1, rel: 0.3 }); if (u1 < 1) p = R.walk(p, t * 1.7 + 0.5, wk(u1)); finish(f, p, 0, t);
      f = cast.M1; show(f, 1); place(f, U.lerp(4.0, LAY.M1[0], u2), U.lerp(-8.4, LAY.M1[1], u2), U.lerp(-1.45, LAY.M1[2], u2)); p = idle(f, t, { lsx: 0.2, lel: 0.5, rsx: 0.2, rel: 0.4 }); if (u2 < 1) p = R.walk(p, t * 1.7 + 0.2, wk(u2)); finish(f, p, 0, t);
      f = cast.M2; show(f, 1); place(f, U.lerp(5.1, LAY.M2[0], u2), U.lerp(-9.0, LAY.M2[1], u2), U.lerp(-1.45, LAY.M2[2], u2)); p = idle(f, t, { lsx: 0.2, lel: 0.5, rsx: 0.2, rel: 0.4 }); if (u2 < 1) p = R.walk(p, t * 1.7 + 0.7, wk(u2)); finish(f, p, 0, t);
    }
    /* ================================ 2g TALK (st_right two-shot) ================================ */
    else if (shot === 'talk') {
      var ptk = prog('talk'); cd = { pos: [0.0 + 0.04 * Math.sin(t * 0.4), 1.5, -0.35], tgt: [0.0, 1.43, -3.1], fov: 36, hy: 0.5, zoom: 1.0 }; plateList.push(['st_right', fitPlate('st_right', 0.5, 1.18 + 0.04 * ptk, 0), 1, 0.95, 0.85]);
      var tk1 = speakAt('P1'), tk2 = speakAt('P2'), who = function (f, tk, other, base, hd) {
        p = idle(f, t, { hx: 0.04, hy: 0.0, lsx: 0.2, lel: 0.6, rsx: 0.1, rel: 0.5 }); if (tk) { var kk = (Math.sin(t * 2.6 + f.seed) > 0.1) ? 1 : 0; p.rsx += 0.45 * kk * (0.5 + 0.5 * Math.sin(t * 5)); p.rel += 0.4 * kk; p.hx += 0.05 * Math.sin(t * 4.3 + f.seed); p.hy += 0.06 * Math.sin(t * 1.9); } else { p.hx += 0.03 * Math.sin(t * 1.1 + f.seed); }
        return p; };
      f = cast.P1; show(f, 1); place(f, -0.33, -3.1, 0.85); p = who(f, tk1); finish(f, p, 0, t);
      if (tk1) talkF(f, 'calm', tk1.text, tk1.t0 + 0.05, 8.2, 0.6, { browUp: 0.1 }); else setF(f, 'focused', { lidUp: 0.25, lookX: 0.35 });
      f = cast.P2; show(f, 1); place(f, 0.33, -3.1, -0.85); p = who(f, tk2);
      if (!tk2) { /* writes in the notepad: left hand holds it at the chest, right hand with the pen scribbles */
        upd(f, p); var padT = wp(f.chest, 0.07, 0.0, 0.2), penT = wp(f.chest, 0.0 + 0.012 * Math.sin(t * 17), 0.01 + 0.01 * Math.sin(t * 13), 0.205); R.reach(f, 'l', p, wp(f.chest, 0.09, -0.04, 0.17)); R.reach(f, 'r', p, wp(f.chest, -0.02 + 0.015 * Math.sin(t * 15), -0.01 + 0.012 * Math.sin(t * 11), 0.19)); p.hx = 0.28; p.lgrip = 0.8; p.rgrip = 0.85; }
      finish(f, p, 0, t);
      if (tk2) talkF(f, 'calm', tk2.text, tk2.t0 + 0.05, 8.2, 0.6, { browUp: 0.1 }); else setF(f, 'focused', { lookY: -0.3, lidUp: 0.3 });
      /* the witness, out of focus, trembling behind */
      f = cast.W; show(f, 1); place(f, 0.05, -6.2, 0.1); finish(f, idle(f, t, witnessHands), 1.1, t); setF(f, 'fear', { quiver: 0.2 });
      f.chest.getWorldPosition(tmp2); var wsc = project(tmp2); info.blurs.push({ x: wsc[0], y: wsc[1] + 40, rx: 150, ry: 330, blur: 9 });
    }
    /* ================================ 2h-1 LEGS (st_low) ================================ */
    else if (shot === 'legs') {
      var pl = prog('legs'); cd = { pos: [0.12 + 0.006 * Math.sin(t * 9), 0.34 + 0.004 * Math.sin(t * 11), -0.15], tgt: [0.0, 0.34, -1.5], fov: 44, hy: 0.62, roll: 0.01 * Math.sin(t * 7) };
      plateList.push(['st_low_b', fitPlate('st_low_b', 0.17, 1.4, 0), 1, 0.8, 0.55]);
      f = cast.W; show(f, 1); place(f, 0.0, -1.5, 0.35); p = idle(f, t, R.pose({ lean: 0.06, hx: 0.2, lsx: 0.15, lel: 0.3, rsx: 0.15, rel: 0.3, lgrip: 0.85, rgrip: 0.85, lkn: 0.25, rkn: 0.22 }));
      var kw = Math.sin(t * 52), kw2 = Math.sin(t * 52 + 2.4), kn = 0.5 + 0.5 * Math.sin(t * 17);
      p.lhz = 0.0 - 0.07 * (0.5 + 0.5 * kw); p.rhz = 0.0 - 0.07 * (0.5 + 0.5 * kw2); p.lkn = 0.3 + 0.16 * kw2 + 0.06 * Math.sin(t * 31); p.rkn = 0.26 + 0.16 * kw + 0.06 * Math.sin(t * 29); p.lhx = 0.06 * Math.sin(t * 23); p.rhx = 0.06 * Math.sin(t * 27 + 1);
      finish(f, p, 1.4, t); setF(f, 'fear');
      if (!ripples) { ripples = []; for (var rq = 0; rq < 4; rq++) { var rm = new T.Mesh(new T.TorusGeometry(1, 0.035, 4, 40), new T.MeshBasicMaterial({ color: 0xbfd6ea, transparent: true, opacity: 0, depthWrite: false })); rm.rotation.x = Math.PI / 2; scene.add(rm); ripples.push(rm); } }
      var shoeW = wp(f.leg.l.kn, 0, -0.411, 0); shoeW.y = 0.008;
      ripples.forEach(function (rm, rq) { var ph = ((t * 2.2 + rq / 4) % 1); rm.visible = true; rm.position.set(shoeW.x, 0.008, shoeW.z + 0.03); rm.scale.set(0.05 + 0.26 * ph, 0.05 + 0.26 * ph, 0.05 + 0.26 * ph); rm.material.opacity = 0.5 * (1 - ph) * (1 - ph) * (ph < 0.08 ? ph / 0.08 : 1); });
    }
    /* ================================ 2h-2 FIST (st_side) ================================ */
    else if (shot === 'fist') {
      cd = { pos: [-1.35, 0.95, -0.6], tgt: [-0.02, 0.92, -1.55], fov: 50, hy: 0.5, roll: 0.0 };
      f = cast.W; show(f, 1); place(f, 0.0, -1.55, 0.0);
      var hits = PT.hits, hitP = 0, i2; for (i2 = 0; i2 < hits.length; i2++) { var dh = t - hits[i2]; if (dh >= 0) hitP = Math.max(hitP, Math.exp(-dh * 16)); }
      p = idle(f, t, R.pose({ lean: 0.2, hx: 0.25, lsx: 0.1, lel: 0.3, lkn: 0.2, rkn: 0.2, lgrip: 0.8 }));
      var grip = U.lerp(0.35, 1.0, ramp(t, 33.55, 33.9, E.softLand)); p.rgrip = grip;
      /* right fist: raise -> strike the front of the thigh -> recoil -> raise -> strike -> hold */
      var up = new T.Vector3(-0.17, 0.3, 0.28), hitT = new T.Vector3(-0.115, -0.15, 0.12), rest = new T.Vector3(-0.22, -0.28, 0.05), tg;
      var seg = function (a, b, u) { return a.clone().lerp(b, u); };
      var h1 = hits[0], h2 = hits[1];
      if (t < h1 - 0.5) tg = rest; else if (t < h1 - 0.14) tg = seg(rest, up, E.softInOut((t - (h1 - 0.5)) / 0.36)); else if (t < h1) { var us = (t - (h1 - 0.14)) / 0.14; tg = seg(up, hitT, us * us); }
      else if (t < h1 + 0.2) tg = seg(hitT, up, E.softLand((t - h1) / 0.2)); else if (t < h2 - 0.14) tg = up.clone().add(new T.Vector3(0, 0.02 * Math.sin(t * 20), 0.0));
      else if (t < h2) { var us2 = (t - (h2 - 0.14)) / 0.14; tg = seg(up, hitT, us2 * us2); } else if (t < h2 + 0.45) tg = seg(hitT, new T.Vector3(-0.16, -0.2, 0.11), E.softLand((t - h2) / 0.45)); else tg = seg(new T.Vector3(-0.16, -0.2, 0.11), rest, ramp(t, h2 + 0.45, h2 + 1.3, E.softInOut));
      p.rkn += 0.28 * hitP; p.rhx = (p.rhx || 0) + 0.18 * hitP; p.lean += 0.1 * hitP; p.hx += 0.1 * hitP;
      upd(f, p); var tw = f.hips.localToWorld(tg.clone()); R.reach(f, 'r', p, tw);
      finish(f, p, 1.1, t); setF(f, 'fear', { quiver: 0.2, lookY: -0.2 }); info.shake = 0.012 * hitP; cd.pos[1] += U.wob(t, 2, 6) * info.shake; cd.pos[0] += U.wob(t, 5, 6) * info.shake;
      plateList.push(['st_side_b', fitPlate('st_side_b', 0.58, 1.4, 0), 1, 0.8, 0.6]);
    }
    /* ================================ 2h-3 FACE (st_facade) ================================ */
    else if (shot === 'face') {
      var pf = prog('face'); cd = { pos: [0.0, 1.66, 0.0], tgt: [0.0, 1.62, -1.2], fov: 30, hy: 0.56, roll: 0.01 * Math.sin(t * 0.7) };
      plateList.push(['st_facade_b', fitPlate('st_facade_b', 0.6, 1.3 + 0.1 * pf, 0), 1, 0.85, 0.7]);
      f = cast.W; show(f, 1); hi(f); place(f, 0.0, -U.lerp(1.28, 1.15, pf), 0.0);
      var turn = ramp(t, 37.2, 37.8, E.softInOut), shout = ramp(t, 37.8, 38.1, E.softLand), look = ramp(t, 36.8, 37.1, E.softLand);
      p = idle(f, t, R.mix(witnessHands, R.pose({ lean: 0.06, hx: 0.05 }), 0.6)); p.hy = 0.5 * turn; p.hx += -0.08 * shout; p.lean += 0.05 * shout; finish(f, p, 1.0 + 0.4 * shout, t);
      var gz3 = gaze(t, 1.7, 0.45, 0.6), st3 = FACE.mix('fear', 'plead', shout); st3.lookX = U.lerp(gz3.lookX, 0.42, look) * (1 - 0.6 * turn); st3.lookY = U.lerp(gz3.lookY, -0.02, look); st3.sweat = 1; st3.quiver = 0.2; st3.tear = 0.5 * shout;
      f.fs = FACE.talk(st3, t, TL.big[2].text, 38.15, 6.2, 0.7);
      p.hk = 0.06; R.apply(f, R.tremble(p, t, 1.0 + 0.4 * shout, f.seed), t);
    }
    /* ================================ 2i MIDDLE FRAME ================================ */
    else if (shot === 'mid') {
      cd = camMid(); plateList.push(['st_main', fitPlate('st_main', HY, 1.0), 1, 1, 0.95]); putBody();
      f = standW(); var sh = ramp(t, 40.1, 40.5, E.whip); p = idle(f, t, R.mix(witnessStand, witnessShout, sh)); p.lean += Math.sin(t * 5) * 0.02 * sh; finish(f, p, 0.9, t);
      f.fs = FACE.talk(FACE.state('plead', { open: 0.5 }), t, TL.big[3].text, 40.45, 5.8, 0.6);
      bystanders('idle');
      f = cast.P1; show(f, 1); place(f, LAY.P1[0], LAY.P1[1], LAY.P1[2]); p = idle(f, t, { hx: 0.04, hy: -0.4, lsx: 0.2, lel: 0.6, rsx: 0.1, rel: 0.5 }); finish(f, p, 0, t); setF(f, 'focused', { lidUp: 0.3, lookX: -0.4, smile: -0.2 });
      f = cast.P2; show(f, 1); place(f, LAY.P2[0], LAY.P2[1], LAY.P2[2]); p = idle(f, t, { hx: 0.22, hy: -0.3, lsx: 0.2, lel: 0.6, rsx: 0.1, rel: 0.5 }); finish(f, p, 0, t); setF(f, 'focused', { lidUp: 0.35, lookX: -0.3, lookY: -0.1 });
      f = cast.M1; show(f, 1); place(f, LAY.M1[0], LAY.M1[1], LAY.M1[2]); finish(f, idle(f, t, { lsx: 0.1, lel: 0.4, rsx: 0.1, rel: 0.4 }), 0, t); setF(f, 'focused');
      f = cast.M2; show(f, 1); place(f, LAY.M2[0], LAY.M2[1], LAY.M2[2]); finish(f, idle(f, t, { lsx: 0.1, lel: 0.4, rsx: 0.1, rel: 0.4 }), 0, t); setF(f, 'focused');
    }
    /* ================================ 3a / 3b void world ================================ */
    else if (shot === 'voidA' || shot === 'voidB') {
      var cm = camMid(), push = 0;
      if (shot === 'voidB') { var tpw = TL.soulTp('W'); push = ramp(t, tpw - 2.2, tpw - 0.3, E.softInOut) * (1 - ramp(t, tpw + 1.0, tpw + 2.4, E.softInOut)); }
      cd = { pos: [U.lerp(0.1, -0.9, push), U.lerp(1.35, 1.27, push), U.lerp(0.1, -3.05, push)], tgt: [U.lerp(0.1, -1.0, push), U.lerp(1.35, 1.22, push), -8 + 3.6 * push], fov: 60, hy: HY };
      var dpos = deathPath(t), layout = ['W', 'C1', 'C2', 'C3', 'P1', 'P2', 'M1', 'M2'];
      layout.forEach(function (id) {
        f = cast[id]; show(f, 1); place(f, LAY[id][0], LAY[id][1], LAY[id][2]); p = idle(f, t, { hx: 0.1, lsx: 0.15, lel: 0.4, rsx: 0.15, rel: 0.4 }); if (id === 'W') p = idle(f, t, witnessStand);
        finish(f, p, id === 'W' ? 0.7 : 0, t); f.shadow.visible = true;
        if (id === 'W') setF(f, 'fear', { quiver: 0.2 }); else if (id === 'P1' || id === 'P2' || id === 'M1' || id === 'M2') setF(f, 'calm');
        if (expl > 0.35) soulFX(f, t, TL.S.civ[id] !== undefined ? id : null);
      });
      var va = 0; /* plates: the street fades into the fog */
      if (t < 46.4) { var a = 1 - ramp(t, Tm.voidA[0], 46.2, E.softInOut); plateList.push(['st_main', fitPlate('st_main', HY, 1.0), a, 1 - 0.8 * (1 - a), 1 - 0.45 * (1 - a)]); }
    }
    /* ================================ 3c passes ================================ */
    else if (shot === 'pass') {
      var vgt = t < 60.9 ? 0 : t < 63.5 ? 1 : 2, amps = [1.0, 0.45, 0.08], amp = amps[vgt];
      cd = { pos: [0, 1.3, 0], tgt: [0, 1.3, -8], fov: 52, hy: 0.55, zoom: 1.04 + 0.03 * vgt + 0.05 * ((t - 58) % 2.7) / 2.7 };
      var pk = 9, ii; for (ii = 0; ii < 3; ii++) pk = Math.min(pk, Math.abs(t - DT.passes[ii])); var pxm = Math.exp(-pk * pk / 0.5);
      var al = function (f, x, z, hd, a, face) { show(f, 1); place(f, x, z, hd); finish(f, idle(f, t, { hx: 0.05, lsx: 0.15, lel: 0.5, rsx: 0.12, rel: 0.45 }), 0, t); setSoul(f, true, a * (0.8 + 0.2 * pxm), t, pxm); f.shadow.visible = true; setF(f, face || 'calm'); };
      var inA = ramp(t, Tm.pass[0], Tm.pass[0] + 0.7, E.softInOut);
      var street = fitPlate('police', cd.hy, cd.zoom), corr = fitPlate('corridor', cd.hy, cd.zoom);
      if (vgt === 1) plateList.push(['corridor', corr, 1, 0.3, 0.7, [0.85, 0.95, 1.1]]); else plateList.push(['police', street, vgt === 0 ? inA : 1, vgt === 0 ? 0.35 : 0.3, 0.55, [0.9, 0.95, 1.1]]);
      if (vgt === 0) al(cast.P1, 0.0, -4.2, 0.0, amp); else if (vgt === 1) al(cast.M1, 0.0, -4.4, 0.0, amp); else { al(cast.P2, -0.75, -4.6, 0.1, amp); al(cast.M2, 0.8, -4.6, -0.1, amp); }
    }
    /* ================================ 4 RETURN: the shroud ================================ */
    else if (shot === 'ret') {
      cd = camMid(); var b4 = ramp(t, Tm.ret[0], Tm.ret[0] + 1.4, E.softInOut); if (TOPV) cd = { pos: [-0.1, 4.6, -5.0], tgt: [-0.1, 0, -5.5], fov: 40, hy: HY }; plateList.push(['st_main', fitPlate('st_main', HY, 1.0), 1, U.lerp(0.35, 1, b4), U.lerp(0.55, 1, b4)]);
      putBody(); f = standW(); finish(f, idle(f, t, witnessStand), 0.9 * (1 - ramp(t, 76, 78)) + 0.3, t); setF(f, FACE.mix('fear', 'sad', ramp(t, 70, 74)), { quiver: 0.2 });
      bystanders('idle'); cast.C1.fs = FACE.state('sad', { tear: 0.5, lookY: -0.2 });
      f = cast.P1; show(f, 1); place(f, -1.8, -6.3, 0.5); finish(f, idle(f, t, { hx: 0.12, lsx: 0.1, lel: 0.3, rsx: 0.1, rel: 0.3 }), 0, t); setF(f, 'sad', { tear: 0, smile: -0.2 });
      f = cast.P2; show(f, 1); place(f, 1.95, -6.4, -0.55); finish(f, idle(f, t, { hx: 0.25, lsx: 0.1, lel: 0.3, rsx: 0.1, rel: 0.3 }), 0, t); setF(f, 'sad', { tear: 0, smile: -0.1, lookY: -0.3 });
      /* medics carry the sheet */
      D.group.updateMatrixWorld(true); var bh = wp(D.head, 0, 0.13, 0), bf1 = wp(D.leg.l.kn, 0, -0.411, 0), bf2 = wp(D.leg.r.kn, 0, -0.411, 0), bcx = (bh.x + (bf1.x + bf2.x) / 2) / 2, bcz = (bh.z + (bf1.z + bf2.z) / 2) / 2, hx1 = bcx - 0.95, hx2 = bcx + 0.95, R0 = Tm.ret[0], tCarry = 69.3, tLift = 70.0, tRel = PT.release;
      var medicSet = function (ts, finalPass) {
        var zm, yh, zh, lean, walk = 0, tg, relx = ts > tRel;
        if (ts < tCarry) { zm = U.lerp(-10.8, bcz - 1.6, ramp(ts, R0, tCarry, E.cruise)); yh = 1.15; zh = zm + 0.3; walk = 0.85; }
        else if (ts < tLift) { zm = bcz - 1.6; yh = U.lerp(1.15, 1.8, E.softInOut((ts - tCarry) / (tLift - tCarry))); zh = zm + 0.2; }
        else if (ts < tRel) { var us = E.softInOut((ts - tLift) / (tRel - tLift)); zm = U.lerp(bcz - 1.6, bcz - 1.1, us); yh = U.lerp(1.8, 1.1, us * us); zh = U.lerp(bcz - 1.4, bcz - 0.8, us); walk = 0.5 * (1 - Math.abs(2 * us - 1)); }
        else { var ur = ramp(ts, tRel, tRel + 1.6, E.softInOut); zm = bcz - 1.1; yh = U.lerp(1.1, 0.78, ur); zh = bcz - 0.8; }
        lean = ts > tLift && ts < tRel + 0.4 ? 0.28 * Math.sin(U.clamp((ts - tLift) / (tRel - tLift), 0, 1) * 1.6) : 0.05;
        var ms = [[cast.M1, hx1 - 0.2, 'l', hx1], [cast.M2, hx2 + 0.2, 'r', hx2]], hp = [];
        ms.forEach(function (m, i) {
          var mf = m[0]; show(mf, 1); place(mf, m[1], zm, 0.05 * (i ? -1 : 1)); var pp = idle(mf, ts, { lean: lean, hx: -0.1 + 0.2 * (lean / 0.28) }); if (walk) pp = R.walk(pp, ts * 1.7 + i * 0.4, walk);
          R.reach(mf, m[2], pp, new T.Vector3(m[3], yh, zh)); mf.fs = FACE.state('focused', { lidUp: 0.25 });
          if (finalPass) finish(mf, pp, 0, ts); else { R.apply(mf, pp); }
          mf.root.updateWorldMatrix(true, true); var w = new T.Vector3(); mf.arm[m[2]].wr.getWorldPosition(w); w.y -= 0.0; hp.push([w.x, w.y, w.z]);
        });
        return { a: hp[0], b: hp[1], release: relx, settle: ts > tRel + 2.4, wind: ts < tRel ? 0.9 : 0.12 };
      };
      /* colliders: the lying body (head, neck/torso, shoulders, pelvis, arms, both legs + feet) and every standing figure near the drop */
      var cols = [], V = function (v) { return [v.x, v.y, v.z]; }, th = 0.014, cp = function (a, b, r) { cols.push({ a: V(a), b: V(b), r: r + th }); };
      D.root.updateWorldMatrix(true, true);
      cols.push({ a: V(wp(D.head, 0, 0.12, 0)), r: 0.145 + th });
      cp(wp(D.chest, 0, 0.2, 0), wp(D.hips, 0, 0.0, 0), 0.125); cp(wp(D.chest, 0.17, 0.12, 0), wp(D.chest, -0.17, 0.12, 0), 0.09); cp(wp(D.hips, 0.075, 0, 0), wp(D.hips, -0.075, 0, 0), 0.11);
      ['l', 'r'].forEach(function (sd) {
        cp(wp(D.leg[sd].hp, 0, 0, 0), wp(D.leg[sd].kn, 0, 0, 0), 0.085); cp(wp(D.leg[sd].kn, 0, 0, 0), wp(D.leg[sd].kn, 0, -0.411, 0), 0.075); cp(wp(D.leg[sd].kn, 0, -0.441, 0), wp(D.leg[sd].kn, 0, -0.49, 0.13), 0.062);
        cp(wp(D.arm[sd].sh, 0, 0, 0), wp(D.arm[sd].el, 0, 0, 0), 0.06); cp(wp(D.arm[sd].el, 0, 0, 0), wp(D.arm[sd].wr, 0, -0.04, 0), 0.055);
      });
      ['W', 'P1', 'P2', 'C1', 'C2', 'C3'].forEach(function (id) {
        var g = cast[id]; if (!g.group.visible) return; g.root.updateWorldMatrix(true, true);
        cp(wp(g.hips, 0, 0, 0), wp(g.chest, 0, 0.15, 0), 0.21); cols.push({ a: V(wp(g.head, 0, 0.12, 0)), r: 0.17 });
        ['l', 'r'].forEach(function (sd) { cp(wp(g.leg[sd].hp, 0, 0, 0), wp(g.leg[sd].kn, 0, 0, 0), 0.12); cp(wp(g.leg[sd].kn, 0, 0, 0), wp(g.leg[sd].kn, 0, -0.45, 0), 0.11); cp(wp(g.leg[sd].kn, 0, -0.5, 0.0), wp(g.leg[sd].kn, 0, -0.5, 0.13), 0.09); });
      });
      if (TOPV) { if (!window.__dbgM) { window.__dbgM = []; for (var qd = 0; qd < 200; qd++) { var dm = new T.Mesh(new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial({ color: 0xff3366, wireframe: true })); scene.add(dm); window.__dbgM.push(dm); } }
        var qi = 0; window.__dbgM.forEach(function (m) { m.visible = false; }); cols.forEach(function (c) { var n = c.b ? 5 : 1, u; for (u = 0; u < n; u++) { var m = window.__dbgM[qi++]; if (!m) return; var w = n > 1 ? u / (n - 1) : 0; m.visible = true; m.position.set(c.a[0] + (c.b ? (c.b[0] - c.a[0]) * w : 0), c.a[1] + (c.b ? (c.b[1] - c.a[1]) * w : 0), c.a[2] + (c.b ? (c.b[2] - c.a[2]) * w : 0)); m.scale.setScalar(c.r); } }); }
      var fi = Math.round((t - R0) * 30);
      CLOTH.update(cloth, fi, function (k) { return medicSet(R0 + k / 30, false); }, cols, t < tRel ? 0.9 : 0.12);
      medicSet(t, true); cloth.mesh.visible = true; if (window.__DBG) { var hh = wp(D.hips, 0, 0, 0); console.error('DBG2 hips=' + hh.x.toFixed(2) + ',' + hh.y.toFixed(2) + ',' + hh.z.toFixed(2) + ' proj head=' + project(bh).map(Math.round) + ' hips=' + project(hh).map(Math.round) + ' feet=' + project(bf1).map(Math.round) + ' cam=' + cd.pos); var pa = cloth.p, cx = 0, cy = 0, cz = 0, q; for (q = 0; q < pa.length; q += 3) { cx += pa[q]; cy += pa[q + 1]; cz += pa[q + 2]; } var nn = pa.length / 3; console.error('DBG t=' + t.toFixed(1) + ' body c=' + bcx.toFixed(2) + ',' + bcz.toFixed(2) + ' head=' + bh.x.toFixed(2) + ',' + bh.y.toFixed(2) + ',' + bh.z.toFixed(2) + ' feet=' + bf1.x.toFixed(2) + ',' + bf1.z.toFixed(2) + ' sheet c=' + (cx / nn).toFixed(2) + ',' + (cy / nn).toFixed(2) + ',' + (cz / nn).toFixed(2)); }
      /* censor fades once covered; a little blood stays at the edge */
      info.censorA = 1 - ramp(t, tRel + 0.6, tRel + 1.4); var cv = ramp(t, tRel, tRel + 0.9, E.softInOut); if (cv > 0) info.poolMod = { k: U.lerp(1, 0.5, cv), dx: -0.35 * cv, dy: 0.85 * cv, a: U.lerp(1, 0.3, cv) };
    }
    /* ================================ END ================================ */
    else { }

    ids.forEach(function (id) { var g = cast[id]; if (g.group.visible) FACE.apply(g, g.fs, t); });
    /* ---- plates ---- */
    for (var nm in plates) plates[nm].visible = false; voidG.visible = false;
    for (var pi = 0; pi < plateList.length; pi++) { var pp = plateList[pi]; setPlate(pp[0], pp[1], pp[2], pp[3], pp[4], pp[5]); }
    var vA = (t >= Tm.voidA[0] && t < Tm.pass[0]) ? vm : END ? ramp(t, Tm.end[0] + 0.2, Tm.end[0] + 1.6) * 0.8 : 0;
    if (vA > 0.002) {
      voidG.visible = true; voidG.bg.material.uniforms.alpha.value = vA;
      voidG.fogL.forEach(function (L) { L.m.material.opacity = L.base * vA; L.tex.offset.set(t * L.sp * 0.08 + L.i * 0.3, -t * 0.004 * L.ph + L.i * 0.17); L.m.position.x = Math.sin(t * 0.07 * L.ph + L.i) * 0.08; });
      voidG.shaft.material.opacity = (0.2 + 0.07 * Math.sin(t * 0.5)) * vA * (END ? 0.5 : 1);
      dust.forEach(function (d) { var x = ((d.x + t * d.sp * 0.4 + 0.1 * Math.sin(t * 0.6 + d.ph)) % 1) * 2.4 - 1.2, y = ((d.y + t * d.sp) % 1) * 4.0 - 2.0; d.s.position.set(x, y, 0.1); d.s.scale.setScalar(d.sz * (0.7 + 0.3 * Math.sin(t * 1.3 + d.ph))); d.s.material.opacity = 0.5 * vA; });
    }
    frontScene.fm.material.opacity = (t >= Tm.voidA[0] && t < Tm.pass[0]) ? vA * 0.28 : 0; frontScene.ft.offset.set(t * 0.006, 0);

    /* ===== death ===== */
    var dp = deathPath(t);
    if (dp && dp.vis) {
      var d = death; d.group.visible = true; d.group.position.set(dp.x, 0, dp.z); d.body.rotation.set(0, dp.dir, Math.sin(t * 1.3) * 0.025); d.body.position.y = Math.sin(t * 2.1) * 0.03;
      d.scythe.rotation.x = Math.sin(t * 1.7) * 0.05; d.group.scale.setScalar(1.0 * (dp.sc || 1)); R.setDeathOpacity(d, dp.a);
    }
    /* ---- venom trail: black glossy goo tendrils streaming from the robe hem along the path, tapering and dissolving over ~1.6 s ---- */
    {
      var TRL = 1.6, vi = 0, anyV = false, VH = [0.04, 0.1, 0.26, 0.5, 0.78, 1.05, 0.18], VZ = [0, 0.1, -0.1, 0.14, -0.14, 0.06, -0.05];
      venom.sp.forEach(function (m) { m.visible = false; }); venom.st.forEach(function (m) { m.visible = false; m.material.opacity = 0; });
      if (shot === 'voidA' || shot === 'voidB' || shot === 'pass' || shot === 'ret') {
        for (var tj = 0; tj < VN_T; tj++) for (var tk = 0; tk < VN_K; tk++) {
          var ag = tk / (VN_K - 1) * TRL + 0.02, u = ag / TRL, tsv = t - ag, ps2 = deathPath(tsv), m = venom.sp[tj * VN_K + tk];
          if (!ps2 || !ps2.vis || (ps2.a !== undefined && ps2.a < 0.05)) continue;
          var wob = Math.sin(tsv * (2.3 + tj * 0.7) + tj * 1.9) * (0.04 + 0.16 * u), wob2 = Math.sin(tsv * (1.7 + tj * 0.4) + tj) * 0.1 * u;
          var yy = Math.max(0.025, VH[tj] * (1 - 0.65 * u) * (0.85 + 0.15 * Math.sin(tsv * 3 + tj)) + 0.08 * u * Math.sin(tsv * 4.1 + tj * 2.2) - 0.18 * u * u * (tj > 1 ? 1 : 0));
          var nxt = deathPath(tsv + 0.03), spd = (nxt && nxt.vis && ps2.x !== undefined) ? Math.hypot(nxt.x - ps2.x, nxt.z - ps2.z) / 0.03 : 0, gap = spd * TRL / (VN_K - 1), r0 = (tj === 0 ? 0.15 : 0.065 + 0.03 * (tj % 3));
          var r = Math.max(r0, Math.min(0.5 * gap, 0.12)) * Math.pow(Math.max(0, 1 - u), 0.85) * Math.min(1, ag / 0.1 + 0.3) * (1 + 0.2 * Math.sin(tsv * 9 + tk * 0.7 + tj));
          if (r < 0.004) continue; anyV = true;
          m.visible = true; m.position.set(ps2.x + wob2 + 0.06 * (tj - 3) * 0.3 * u, yy, ps2.z + VZ[tj] * (0.5 + u) + wob); var rr = Math.pow(Math.max(0, 1 - u), 0.85) * Math.min(1, ag / 0.1 + 0.3) * r0; m.rotation.y = spd > 0.01 ? Math.atan2(nxt.x - ps2.x, nxt.z - ps2.z) : 0; m.scale.set(Math.min(r, rr * 1.2 + 0.004) * 1.15, Math.min(r, rr * 1.2 + 0.004) * (tj === 0 ? 0.55 : 1), Math.max(r * 1.25, 0.62 * gap));
        }
        for (var qs = 0; qs < venom.st.length; qs++) { var ag2 = qs / (venom.st.length - 1) * 2.0 + 0.03, u2 = ag2 / 2.0, ps3 = deathPath(t - ag2); if (!ps3 || !ps3.vis || (ps3.a !== undefined && ps3.a < 0.05)) continue; var st = venom.st[qs]; st.visible = true; st.position.x = ps3.x + 0.05 * Math.sin(qs * 2.3); st.position.z = ps3.z + 0.12 * Math.sin(qs * 1.7); var sr = 0.18 + 0.1 * Math.sin(qs * 3.1) + 0.12 * u2; st.scale.set(sr, sr * 0.8, 1); st.material.opacity = 0.55 * Math.pow(1 - u2, 1.4) * Math.min(1, ag2 / 0.15); }
      }
      venom.g.visible = anyV || venom.st.some(function (m) { return m.visible; });
    }
    smoke.forEach(function (s) {
      var age = 0.22 * (s.k + 1), ts = t - age, ps = deathPath(ts), o = 0;
      if (ps && ps.vis && smokeRange(t) && smokeRange(ts)) {
        var h1 = U.hash(s.k + 1.7), h2 = U.hash(s.k * 3.1 + 0.4);
        s.s.position.set(ps.x + (h1 - 0.5) * 0.5 + 0.1 * age, 0.25 + age * 0.12 + h2 * 0.35, ps.z + (h2 - 0.5) * 0.4);
        s.s.scale.setScalar(0.7 + age * 0.45); o = 0.42 * (1 - age / 7.6) * Math.min(1, age * 2.5) * (ps.a || 1) * (dp && dp.vis ? 1 : 0.7); if (t >= Tm.ret[0]) o *= 0.5;
      }
      s.s.material.opacity = Math.max(0, o); s.s.visible = o > 0.003;
    });

    /* ---- camera (+ shakes) ---- */
    if (!cd) cd = { pos: [0, 1.3, 0], tgt: [0, 1.3, -8], fov: 60, hy: HY };
    var shake = info.shake || 0;
    if (t >= PT.impact - 0.15 && t < Tm.wide[0]) shake = Math.exp(-(t - PT.impact) * 7) * (t > PT.impact ? 1 : 0.5) * 0.12;
    var cdd = cd; if (shake) { cdd = Object.assign({}, cd); cdd.pos = [cd.pos[0] + U.wob(t, 3, 4) * shake, cd.pos[1] + U.wob(t, 7, 4) * shake, cd.pos[2]]; cdd.tgt = [cd.tgt[0] + U.wob(t, 5, 4) * shake, cd.tgt[1], cd.tgt[2]]; }
    applyCam(cdd); info.shake = shake;
    /* ---- lights (police sweep) ---- */
    var lt = ramp(t, Tm.arrive[0], Tm.arrive[0] + 1.2, E.softInOut) * (1 - ramp(t, 43, 44)) + ramp(t, Tm.ret[0] + 0.2, Tm.ret[0] + 1.5, E.softInOut) * (1 - ramp(t, 76, 78));
    info.lights = lt;
    lights.red.intensity = lt * 60 * (0.5 + 0.5 * Math.sin(t * 3.4)); lights.blue.intensity = lt * 60 * (0.5 + 0.5 * Math.sin(t * 3.4 + 3.14159));
    lights.red.position.set(-3 + 2 * Math.sin(t * 1.3), 2, -4); lights.blue.position.set(3 + 2 * Math.sin(t * 1.3 + 2), 2, -4);
    lights.hemi.intensity = U.lerp(1.0, 0.8, expl); lights.rim.intensity = U.lerp(2.2, 5.0, expl);
    lights.hemi.color.set(t < 7 ? 0xb4d2e6 : 0x9fc0d8); lights.key.intensity = U.lerp(1.3, 0.6, expl);
    /* ---- hooks for the compositor ---- */
    ['P1', 'P2'].forEach(function (id) { var fgr = cast[id]; fgr.head.getWorldPosition(tmp2); tmp2.y += 0.4; info.heads[id] = project(tmp2); });
    if (info.pool) { var pp2 = info.pool, pr = pp2.r, c = [project(new T.Vector3(pp2.cx + pr, 0, pp2.cz)), project(new T.Vector3(pp2.cx - pr, 0, pp2.cz)), project(new T.Vector3(pp2.cx, 0, pp2.cz + pr * 0.7)), project(new T.Vector3(pp2.cx, 0, pp2.cz - pr * 0.7)), project(new T.Vector3(pp2.cx, 0, pp2.cz))];
      info.poolScr = { x: c[4][0], y: c[4][1], rx: Math.abs(c[0][0] - c[1][0]) / 2, ry: Math.abs(c[2][1] - c[3][1]) / 2 }; }
    if (info.bodyW) { var bx0 = info.bodyW[0], bz0 = info.bodyW[2], e1 = project(new T.Vector3(bx0 + 0.95 - 1.75, 0.1, bz0)), e2 = project(new T.Vector3(bx0 + 0.95 + 0.1, 0.1, bz0)); var rxb = Math.abs(e2[0] - e1[0]) / 2 + 28; info.bodyBox = { x: (e1[0] + e2[0]) / 2, y: (e1[1] + e2[1]) / 2 - 8, rx: rxb, ry: rxb * 0.32 + 34 }; }
    /* flash / black around the impact */
    if (t >= PT.impact && t < PT.impact + 0.1) info.flash = 1;
    if (t >= PT.impact + 0.1 && t < Tm.wide[0]) info.black = 1; else if (t >= Tm.wide[0] && t < Tm.wide[0] + 0.35) info.black = 1 - ramp(t, Tm.wide[0], Tm.wide[0] + 0.35, E.softInOut);
    /* Death-presence vignette: closes to a narrow ellipse around Death (+ the witness) and breathes, ~0.8 s ease in/out */
    {
      var vw = [[44.9, 50.3], [50.5, 57.6], [DT.passes[0] - 1.0, DT.passes[0] + 1.0], [DT.passes[1] - 1.0, DT.passes[1] + 1.0], [DT.passes[2] - 1.0, DT.passes[2] + 1.0]], vv = 0;
      vw.forEach(function (w) { vv = Math.max(vv, E.softInOut(ramp(t, w[0], w[0] + 0.8)) * (1 - E.softInOut(ramp(t, w[1] - 0.8, w[1])))); });
      vv = Math.max(vv, 0.55 * E.softInOut(ramp(t, DT.ghost[0], DT.ghost[0] + 0.8)) * (1 - E.softInOut(ramp(t, DT.ghost[1] - 1.4, DT.ghost[1]))));
      if (vv > 0.003) {
        var dpv = deathPath(t), dsx = W / 2, dsy = H * 0.5, ex = 0.3 * W, ey = 0.34 * H;
        if (dpv && dpv.vis) { var dpr = project(new T.Vector3(dpv.x, 1.0, dpv.z)); dsx = dpr[0]; dsy = dpr[1]; }
        if ((shot === 'voidA' || shot === 'voidB') && cast.W.group.visible) { var wpv = wp(cast.W.chest, 0, 0.1, 0), wpr = project(wpv); var mx = (dsx + wpr[0]) / 2, my = (dsy + wpr[1]) / 2; ex = 0.26 * W + 0.5 * Math.abs(dsx - wpr[0]); ey = 0.3 * H + 0.5 * Math.abs(dsy - wpr[1]); dsx = mx; dsy = my; }
        info.dvig = { v: vv, x: dsx, y: dsy, rx: ex * (1 + 0.035 * Math.sin(t * 2.3)), ry: ey * (1 + 0.035 * Math.sin(t * 2.3 + 1.2)) };
      }
    }
    info.expl = expl;
    /* ---- draw ---- */
    renderer.clear(); renderer.render(plateScene, plateCam); renderer.clearDepth(); renderer.render(scene, cam); renderer.clearDepth(); renderer.render(frontScene, plateCam);
    info.cam = cdd;
    return info;
  };
  return { init: init, render: render, project: project, W: W, H: H, canvas: function () { return renderer.domElement; } };
})();
