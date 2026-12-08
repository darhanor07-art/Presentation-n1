/* WebGL scene: plates (ortho pass), 3D stick-figure cast (perspective pass), front fog (ortho pass). render(t) is a pure function of t. */
var SCN = (function () {
  var T = THREE, U = UT, R = RIG, E = U.EASE, K = U.K, ramp = U.ramp, W = 1080, H = 1920;
  var renderer, plateScene, plateCam, scene, cam, frontScene, plates = {}, voidG, cast = {}, death, lights = {}, fogF = [], dust = [], smoke = [], parapet, jacketM, pov;
  var VH = { street: 0.62, police: 0.52, corridor: 0.4 };   /* horizon row (fraction of image height) of each plate */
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

  /* ---------- init ---------- */
  var init = function (imgs, canvas) {
    renderer = new T.WebGLRenderer({ canvas: canvas, antialias: true, preserveDrawingBuffer: true, alpha: false });
    renderer.setPixelRatio(1); renderer.setSize(W, H, false); renderer.autoClear = false; renderer.setClearColor(0x05070a, 1);
    plateScene = new T.Scene(); frontScene = new T.Scene(); scene = new T.Scene();
    plateCam = new T.OrthographicCamera(-1, 1, PH / 2, -PH / 2, -10, 10);
    cam = new T.PerspectiveCamera(50, W / H, 0.1, 200); cam.position.set(0, 1.5, 0);
    ['street', 'roof', 'building', 'police', 'corridor'].forEach(function (n) {
      var tex = new T.Texture(imgs[n]); tex.needsUpdate = true; tex.colorSpace = T.NoColorSpace; tex.minFilter = T.LinearFilter; tex.generateMipmaps = false;
      var m = new T.Mesh(new T.PlaneGeometry(PW, PH), plateMat(tex)); m.visible = false; plateScene.add(m); plates[n] = m;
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
    cast.J.mTorso.color.set('#59616b');
    /* phone glow on C2 */
    var ph = new T.Sprite(new T.SpriteMaterial({ map: gt, color: 0x9fd8ff, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.9 }));
    ph.scale.set(0.35, 0.35, 1); ph.position.set(0, -0.02, 0.05); cast.C2.arm.r.wr.add(ph); cast.C2.phone = ph;
    var pm = new T.Mesh(new T.BoxGeometry(0.05, 0.09, 0.012), new T.MeshBasicMaterial({ color: 0xcfeeff })); pm.position.set(0, 0, 0.04); cast.C2.arm.r.wr.add(pm); cast.C2.phoneBox = pm;
    /* jacket */
    jacketM = new T.Mesh(new T.PlaneGeometry(0.7, 0.62, 4, 4), new T.MeshStandardMaterial({ color: 0x1f2f55, roughness: 0.9, side: T.DoubleSide })); jacketM.visible = false; scene.add(jacketM);
    /* parapet for 2a */
    parapet = new T.Mesh(new T.BoxGeometry(8, 0.55, 0.45), new T.MeshStandardMaterial({ color: 0x3b4148, roughness: 1 })); parapet.position.set(0, 0.27, -2.3); scene.add(parapet);
    /* death + smoke */
    death = R.makeDeath(); scene.add(death.group);
    var st = document.createElement('canvas'); st.width = st.height = 64; var sx2 = st.getContext('2d'), sg = sx2.createRadialGradient(32, 32, 0, 32, 32, 32);
    sg.addColorStop(0, 'rgba(255,255,255,.9)'); sg.addColorStop(0.5, 'rgba(255,255,255,.35)'); sg.addColorStop(1, 'rgba(255,255,255,0)'); sx2.fillStyle = sg; sx2.fillRect(0, 0, 64, 64);
    var stex = new T.CanvasTexture(st);
    for (var k = 0; k < 34; k++) { var s2 = new T.Sprite(new T.SpriteMaterial({ map: stex, color: 0x1a2330, transparent: true, depthWrite: false, opacity: 0 })); scene.add(s2); smoke.push({ s: s2, k: k }); }
    
  };

  /* ---------- plate placement ---------- */
  var fitPlate = function (name, hy, zoom) {
    var vh = VH[name], s = 1, py = 0;
    for (var i = 0; i < 4; i++) { py = 960 + (vh - 0.5) * 1920 * s - hy * 1920; s = Math.max(1, (960 + Math.abs(py)) / 960) * 1.01; }
    s *= (zoom || 1); py = 960 + (vh - 0.5) * 1920 * s - hy * 1920; return { s: s, px: 0, py: py, rot: 0 };
  };
  var setPlate = function (name, xf, alpha, sat, dim, tint) {
    var m = plates[name]; if (!m) return; m.visible = alpha > 0.002; if (!m.visible) return;
    m.scale.setScalar(xf.s); m.position.set(-(xf.px || 0) / 540, (xf.py || 0) / 540, 0); m.rotation.z = xf.rot || 0;
    var u = m.material.uniforms; u.alpha.value = alpha; u.sat.value = sat; u.dim.value = dim; u.tint.value.set(tint ? tint[0] : 1, tint ? tint[1] : 1, tint ? tint[2] : 1);
  };
  var imgToScreen = function (xf, u, v) { return [540 + (u - 0.5) * 1097 * xf.s - xf.px, 960 + (v - 0.5) * 1920 * xf.s - xf.py]; };

  /* ---------- camera ---------- */
  var HY = 0.545;
  /* "middle frame" camera (2f, reused by 4) */
  var camMid = function (p) { return { pos: [0.1, 1.35, 0.1 - 0.35 * p], tgt: [0.1, 1.35, -8], fov: 60, hy: HY, zoom: 1.0 + 0.04 * p }; };
  var camAt = function (t) {
    if (t < 7) { var z = K(t, [[0, 1.2], [7, 0.55]], E.glide); return { pos: [0.0, 1.42, z], tgt: [0, 1.38, -2.4], fov: 38, hy: 0.5, zoom: 1.12 + 0.12 * t / 7 }; }
    if (t < 9.5) { var q = (t - 7) / 2.5, jz = U.lerp(-0.95, -1.5, ramp(t, 7.2, 9.3, E.cruise)); return { pos: [0, 1.85, jz + 0.8], tgt: [0, 0.05, jz - 1.0], fov: U.lerp(64, 50, E.softInOut(q)), hy: 0.5, roll: 0.07 * Math.sin(q * 6.5) + 0.06 * q, zoom: 1.0 + 0.25 * q }; }
    if (t < 12) return { pos: [0, 1.6, 0], tgt: [0, 1.6, -10], fov: 40, hy: 0.5 };
    if (t < 16) { var p1 = (t - 12) / 4; return { pos: [0.0 + 0.05 * Math.sin(t * 0.7), 1.35, 0.5 - 0.3 * p1], tgt: [0, 1.35, -8], fov: 60, hy: HY, zoom: 1.0 + 0.03 * p1 }; }
    if (t < 22) { var p2 = (t - 16) / 6; return { pos: [0.1 * p2, 1.35, 0.2 - 0.1 * p2], tgt: [0, 1.35, -8], fov: 60, hy: HY, zoom: 1.03 + 0.01 * p2 }; }
    if (t < 27) return camMid((t - 22) / 5);
    if (t < 40) return camMid(1 + (t - 27) / 13 * 0.4);
    if (t < 48) { var seg = t < 42.8 ? 0 : t < 45.5 ? 1 : 2; return { pos: [0, 1.3, 0], tgt: [0, 1.3, -8], fov: 52, hy: 0.55, zoom: 1.04 + 0.03 * seg + 0.05 * ((t - 40) % 2.7) / 2.7 }; }
    if (t < 60.1) return camMid((TL.MID - 22) / 5);
    return { pos: [0, 1.3, 0], tgt: [0, 1.3, -8], fov: 60, hy: HY, zoom: 1 };
  };
  var applyCam = function (c, t) {
    cam.fov = c.fov; cam.aspect = W / H; cam.position.set(c.pos[0], c.pos[1], c.pos[2]);
    cam.up.set(Math.sin(c.roll || 0), Math.cos(c.roll || 0), 0); cam.lookAt(c.tgt[0], c.tgt[1], c.tgt[2]);
    cam.updateProjectionMatrix(); cam.projectionMatrix.elements[9] = 2 * c.hy - 1; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld(true);
  };
  var project = function (v) { tmp2.copy(v).project(cam); return [(tmp2.x * 0.5 + 0.5) * W, (1 - (tmp2.y * 0.5 + 0.5)) * H]; };

  /* ---------- death path ---------- */
  var deathPath = function (t) {
    /* returns {x,z,vis,opacity,dir} */
    if (t >= 29 && t < 40) {
      var x, z;
      if (t < 33.5) { var q = ramp(t, 29, 33.5, E.cruise); x = U.lerp(6.5, 3.6, q); z = U.lerp(-20, -5.8, Math.pow(q, 0.8)); }
      else { var q2 = ramp(t, 33.5, 39.5, E.cruise); x = U.lerp(3.6, -5.2, q2); z = U.lerp(-5.8, -5.0, q2); }
      return { x: x, z: z, vis: 1, a: 1, dir: t < 33.5 ? -2.5 : -1.5, sc: 1 };
    }
    if (t >= 40 && t < 48) {
      var P = [41.4, 44.2, 46.8], best = 9; for (var i = 0; i < 3; i++) if (Math.abs(t - P[i]) < Math.abs(best)) best = t - P[i];
      if (Math.abs(best) > 1.7) return { vis: 0 };
      return { x: best * 3.0, z: -6.2, vis: 1, a: 1, dir: Math.PI / 2 - 0.2, sc: 1 };
    }
    if (t >= 48.0 && t < 57) { var q3 = ramp(t, 48.4, 56.5, E.glide); return { x: U.lerp(1.0, 4.0, q3), z: U.lerp(-3.4, -30, q3), vis: 1, a: 0.55 * (1 - ramp(t, 52, 56.5)) * ramp(t, 48.2, 49.4), dir: Math.PI + 0.3, sc: 1 }; }
    return { vis: 0 };
  };

  /* ---------- the layout of everything at time t ---------- */
  var render = function (t) {
    var info = { t: t, body: null, lights: 0, flash: 0, black: 0, heads: {}, shake: 0, voidMix: 0, pool: null };
    var camD = camAt(t), world = t < 7 ? 'street' : 't';
    /* camera shake on impact */
    var shake = 0;
    if (t >= 11.35 && t < 12) shake = Math.exp(-(t - 11.5) * 7) * (t > 11.5 ? 1 : 0.5) * 0.12 + 0.0;
    var cd = camD; if (shake) { cd = Object.assign({}, camD); cd.pos = [camD.pos[0] + U.wob(t, 3, 4) * shake, camD.pos[1] + U.wob(t, 7, 4) * shake, camD.pos[2]]; cd.tgt = [camD.tgt[0] + U.wob(t, 5, 4) * shake, camD.tgt[1], camD.tgt[2]]; }
    applyCam(cd, t);
    /* ---- voidMix / tone ---- */
    var vm = t < 27 ? 0 : t < 29 ? ramp(t, 27, 29.2, E.softInOut) : t < 40 ? 1 : t < 40.7 ? 1 - ramp(t, 40, 40.7, E.softInOut) : 0;
    var expl = (t >= 27 && t < 49) ? (t < 48 ? 1 : 1 - ramp(t, 48, 49.2, E.softInOut)) : 0;   /* "explanation world" tone 0..1 */
    if (t < 29) expl = ramp(t, 27, 29.2, E.softInOut) ; 
    if (t >= 60) expl = ramp(t, 60, 61.5);
    info.voidMix = vm; var END = t >= 60;
    /* ---- plates ---- */
    for (var n in plates) plates[n].visible = false; voidG.visible = false; frontScene.fm = frontScene.fm;
    var zoomOf = function (c) { return c.zoom || 1; };
    var A = 1, sat = 1, dim = 1, tint = null;
    var plateList = [];
    var street = fitPlate('street', camD.hy, zoomOf(camD)), police = fitPlate('police', camD.hy, zoomOf(camD)), corr = fitPlate('corridor', camD.hy, zoomOf(camD));
    if (t < 7) { var hxf = fitPlate('street', 0.5, 1.15 + 0.12 * t / 7); hxf.rot = 0; plateList.push(['street', hxf, 1, 1, 0.95]); }
    else if (t < 9.5) { var q = (t - 7) / 2.5, rf = { s: 1.04 + 0.7 * E.softInOut(q), px: 0, py: -60 * q, rot: camD.roll }; plateList.push(['roof', rf, 1, 1, 0.95]); }
    else if (t < 12) { var q2 = ramp(t, 9.5, 11.5, E.softInOut); var bf = { s: 1.5, px: 270, py: 0, rot: 0 }; bf.py = U.lerp(-463, -252, q2); plateList.push(['building', bf, 1, 1, 0.95]); pov = bf; }
    else if (t < 19.5) plateList.push(['street', street, 1, 1, 0.95]);
    else if (t < 21.5) { plateList.push(['street', street, 1, 1, 0.95]); plateList.push(['police', police, ramp(t, 19.5, 21.5, E.softInOut), 1, 1]); }
    else if (t < 27) plateList.push(['police', police, 1, 1, 1]);
    else if (t < 29.4) { var a = 1 - ramp(t, 27, 29.2, E.softInOut); plateList.push(['police', police, a, 1 - 0.8 * (1 - a), 1 - 0.45 * (1 - a)]); }
    else if (t < 40) { }
    else if (t < 48) {
      var v = t < 42.8 ? 0 : t < 45.5 ? 1 : 2; var inA = ramp(t, 40, 40.7, E.softInOut);
      var pl = (v === 1) ? 'corridor' : 'police', xf = v === 1 ? corr : police;
      if (v === 0) plateList.push(['police', police, inA, 0.35, 0.55, [0.9, 0.95, 1.1]]);
      else if (v === 1) plateList.push(['corridor', corr, 1, 0.3, 0.7, [0.85, 0.95, 1.1]]);
      else plateList.push(['police', police, 1, 0.3, 0.55, [0.9, 0.95, 1.1]]);
    }
    else if (t < 60) { var b4 = ramp(t, 48, 49.4, E.softInOut); plateList.push(['police', police, 1, U.lerp(0.35, 1, b4), U.lerp(0.55, 1, b4)]); }
    for (var pi = 0; pi < plateList.length; pi++) { var pp = plateList[pi]; setPlate(pp[0], pp[1], pp[2], pp[3], pp[4], pp[5]); }
    /* dusk grading for the street plates in 2d-2e : slightly darker */
    /* void world */
    var vA = (t >= 27 && t < 40.7) ? vm : END ? ramp(t, 60.2, 61.6) * 0.8 : 0;
    if (vA > 0.002) {
      voidG.visible = true; voidG.bg.material.uniforms.alpha.value = vA;
      voidG.fogL.forEach(function (L) { L.m.material.opacity = L.base * vA; L.tex.offset.set(t * L.sp * 0.08 + L.i * 0.3, -t * 0.004 * L.ph + L.i * 0.17); L.m.position.x = Math.sin(t * 0.07 * L.ph + L.i) * 0.08; });
      voidG.shaft.material.opacity = (0.2 + 0.07 * Math.sin(t * 0.5)) * vA * (END ? 0.5 : 1);
      dust.forEach(function (d) { var x = ((d.x + t * d.sp * 0.4 + 0.1 * Math.sin(t * 0.6 + d.ph)) % 1) * 2.4 - 1.2, y = ((d.y + t * d.sp) % 1) * 4.0 - 2.0; d.s.position.set(x, y, 0.1); d.s.scale.setScalar(d.sz * (0.7 + 0.3 * Math.sin(t * 1.3 + d.ph))); d.s.material.opacity = 0.5 * vA; });
    }
    frontScene.fm.material.opacity = vA * 0.28 * (t < 40 ? 1 : 0); frontScene.ft.offset.set(t * 0.006, 0);

    /* ---------- cast ---------- */
    var ids = ['W', 'P1', 'P2', 'M1', 'M2', 'C1', 'C2', 'C3', 'D', 'J']; ids.forEach(function (id) { show(cast[id], false); cast[id].soul.visible = false; });
    death.group.visible = false; jacketM.visible = false; parapet.visible = false; cast.C2.phone.visible = cast.C2.phoneBox.visible = false;
    cast.J.spine.visible = true; cast.J.hips.children[0].visible = true; cast.J.root.rotation.set(0, 0, 0);
    var P0 = R.POSE0, base = R.pose({});
    var breath = function (f, t) { return Math.sin(t * 1.9 + f.seed) * 0.012; };
    var sil = expl * ((t >= 40 && t < 48) ? 0.5 : 0.9);
    var setSoul = function (f, on, amp, tt, prox) {
      f.soul.visible = !!on; if (!on) return; prox = prox || 0;
      var j = amp * 0.12, sd = f.seed * 5;
      f.soul.position.set(U.wob(tt, sd + 1, 2.4) * j, 0.12 + U.wob(tt, sd + 2, 2.4) * j, 0.06 + U.wob(tt, sd + 3, 2.4) * j * 0.5);
      var fl = 1 + amp * 0.6 * U.wob(tt, sd + 4, 3.0), g = 0.4 * fl;
      f.glow.scale.set(g, g, 1); if (!f.soulCol) f.glow.material.color.setRGB(1, 0.78 + (1 - amp) * 0.17, 0.5 + (1 - amp) * 0.4); f.orb.scale.setScalar(0.8 + 0.3 * fl * 0.5);
      var ph = (tt * 1.7 + f.seed * 0.37) % 1, ra = prox * (1 - ph) * 0.6; f.ring.material.opacity = ra; f.ring.scale.setScalar(0.12 + ph * 0.75); f.ring.visible = ra > 0.01;
    };
    var finish = function (f, p, tr, tt) { var q = R.tremble(p, tt, tr || 0, f.seed); R.apply(f, q, tt); R.setTone(f, sil); };
    var idle = function (f, tt, extra) { var p = R.pose(extra || {}); p.ry += breath(f, tt); p.lean += Math.sin(tt * 1.9 + f.seed) * 0.01; return p; };
    var dist = function (f, dp) { if (!dp || !dp.vis) return 99; return Math.hypot(f.group.position.x - dp.x, f.group.position.z - dp.z); };
    var dp = deathPath(t);
    /* witness poses */
    var witnessShout = R.pose({ lean: 0.08, hx: -0.12, rsx: 1.35, rel: 0.1, rsz: 0.1, lsx: 0.5, lel: 1.4, lsz: 0.25 });
    var witnessHands = R.pose({ lean: 0.05, hx: 0.12, lsx: 0.95, lel: 1.55, lsz: 0.1, rsx: 0.95, rel: 1.55, rsz: 0.1, lkn: 0.25, rkn: 0.2, lhx: 0.05, rhx: 0.05 });
    var witnessLow = R.pose({ lean: 0.07, hx: 0.25, lsx: 0.35, lel: 1.1, lsz: 0.05, rsx: 0.35, rel: 1.1, rsz: 0.05, lkn: 0.22, rkn: 0.18 });

    var f;
    /* ===== HOOK ===== */
    if (t < 7) {
      f = cast.W; show(f, 1); place(f, 0, -2.0, 0.0); finish(f, idle(f, t, witnessHands), 1.1 + 0.2 * Math.sin(t * 1.3), t);
    }
    /* ===== 2a roof POV: plate-only vertigo push; the shoes are drawn by the compositor ===== */
    else if (t < 9.5) { var st = ramp(t, 7.4, 9.3, E.cruise); info.shoes = { step: st, q: (t - 7) / 2.5 }; }
    /* ===== 2b falling ===== */
    else if (t < 11.5) {
      f = cast.J; show(f, 1); f.shadow.visible = false; var tt = t - 9.5, g = Math.pow(tt / 2.0, 1.9);
      var xf = pov, sp = imgToScreen(xf, 0.855 + 0.02 * g, U.lerp(0.105, 0.6, g)), pos = screenToWorld(sp[0], sp[1], 27.5, new T.Vector3()); info.fall = { x: sp[0], y: sp[1], len: 50 + 260 * g };
      var spin = tt * 4.2 + 1.5 * g;
      f.group.position.set(0, 0, 0); f.root.rotation.set(spin * 0.8, 0.4, spin * 0.35); tmp2.set(0, -0.95, 0).applyEuler(f.root.rotation).add(pos); f.root.position.copy(tmp2);
      var fl = R.pose({ lsx: 2.4 + Math.sin(t * 17) * 0.5, rsx: 2.2 + Math.sin(t * 19) * 0.5, lsz: 0.9, rsz: 0.9, lhx: 0.5 + Math.sin(t * 13) * 0.4, rhx: -0.2 + Math.sin(t * 15) * 0.4, lkn: 0.9, rkn: 0.6, lean: 0.3 });
      R.apply(f, fl); R.setTone(f, 0);
    }
    /* ===== 2c ===== */
    else if (t < 12) { }
    /* ===== 2d-2f, 4 (street / police world) ===== */
    else if (t < 28 || (t >= 48 && t < 60.1)) {
      var inRet = t >= 48, tt2 = t;
      var heading = function (a) { return a; };
      /* body */
      var D = cast.D; show(D, 1); D.shadow.visible = true;
      var bx = 0.75, bz = -5.5;
      place(D, bx, bz, Math.PI / 2, 0.13); D.root.rotation.set(-Math.PI / 2, Math.PI / 2, 0); D.root.rotation.order = 'YXZ';
      var dpose = R.pose({ lsx: 0, lsz: 0.35, rsx: 0.1, rsz: 0.25, lhz: 0.12, rhz: 0.1, hx: 0.0, hy: 0.35, lel: 0.2, rel: 0.1 }); R.apply(D, dpose); R.setTone(D, 0);
      D.shadowHolder.position.set(-0.85, 0, 0); D.shadow.scale.set(1.9, 0.9, 1);
      D.hips.getWorldPosition(tmp2); info.bodyW = [tmp2.x, tmp2.y, tmp2.z]; info.body = project(tmp2);
      info.pool = { cx: bx - 0.95, cz: bz + 0.05, r: K(t, [[12, 0.07], [12.6, 0.24], [20, 0.36], [27, 0.44], [60, 0.54]], E.cruise) };
      /* head for jacket */
      var headPos = new T.Vector3(bx - 1.6, 0.12, bz);
      /* W */
      f = cast.W; show(f, 1);
      var wx = -1.05, wz = -4.4;
      if (t < 16) { place(f, -1.15, -4.6, 0.55); finish(f, idle(f, t, witnessLow), K(t, [[12, 0.3], [15, 0.9]], E.cruise), t); }
      else if (t < 22) { place(f, wx, wz, 0.7); finish(f, idle(f, t, R.mix(witnessLow, witnessHands, ramp(t, 16, 19))), 1.05, t); }
      else if (t < 27) { var sh = ramp(t, 22.3, 22.9, E.whip); place(f, wx, wz, U.lerp(0.7, 1.1, sh)); var pw = idle(f, t, R.mix(witnessHands, witnessShout, sh)); pw.lean += Math.sin(t * 5) * 0.025 * sh; finish(f, pw, 0.95, t); }
      else { place(f, wx, wz, 1.0); finish(f, idle(f, t, R.pose({ lean: 0.05, hx: 0.18, lsx: 0.25, lel: 0.7, rsx: 0.2, rel: 0.6, lkn: 0.2, rkn: 0.15 })), 1.0, t); }
      if (inRet) { place(f, wx, wz, 1.0); finish(f, idle(f, t, R.pose({ lean: 0.05, hx: 0.18, lsx: 0.25, lel: 0.8, rsx: 0.2, rel: 0.7, lkn: 0.2, rkn: 0.15 })), 1.0, t); }
      /* police */
      var chat = function (f, tt, who, quiet) {
        var s = who ? 1 : 0, p = idle(f, tt, { hx: 0.04, lsx: 0.2, lel: 0.6, rsx: 0.1, rel: 0.5 });
        if (!quiet) { var k = (Math.sin(tt * 2.3 + s * 3) > 0.2) ? 1 : 0; p.rsx += 0.6 * k * (0.5 + 0.5 * Math.sin(tt * 5)); p.rel += 0.5 * k; p.hx += 0.06 * Math.sin(tt * 4 + s); p.hy += 0.12 * Math.sin(tt * 1.3 + s); }
        return p; };
      var showP = t >= 16 || inRet;
      if (showP) {
        f = cast.P1; show(f, 1); place(f, 1.25, -5.0, -0.85); finish(f, chat(f, t, 0, false), 0, t);
        f = cast.P2; show(f, 1);
        if (!inRet) { place(f, 2.0, -5.5, -1.1); finish(f, chat(f, t, 1, false), 0, t); }
        else {
          /* #4: stops talking, takes off the jacket, covers the face */
          var jt = t, rest = ramp(jt, 54.8, 55.4, E.softInOut), off = ramp(jt, 56.3, 57.5, E.softLand), wk = ramp(jt, 57.6, 59.3, E.softInOut);
          var px = U.lerp(2.0, headPos.x + 0.45, wk), pz = U.lerp(-5.5, headPos.z + 0.55, wk), hd = U.lerp(-1.1, -2.3, wk);
          place(f, px, pz, jt < 55 ? -1.1 : hd);
          var p4 = jt < 55 ? chat(f, t, 1, false) : idle(f, t, { hx: 0.06, lsx: 0.2, lel: 0.5, rsx: 0.15, rel: 0.5 });
          if (off > 0) { p4.lsx = U.lerp(0.2, 0.5, off); p4.rsx = U.lerp(0.15, 0.5, off); p4.lel = U.lerp(0.5, 1.8 - 0.4 * wk, off); p4.rel = p4.lel; p4.lsz = p4.rsz = 0.5 * (1 - off * 0.5); p4.hx = 0.2; p4.lean = 0.05 + 0.12 * wk; }
          if (jt > 59.3) { p4.lsx = 0.8; p4.rsx = 0.8; p4.lean = 0.2; p4.hx = 0.35; }
          var walkAmt = (jt > 57.6 && jt < 59.3) ? 0.7 : 0; if (walkAmt) p4 = R.walk(p4, (jt - 57.6) * 1.7, walkAmt);
          finish(f, p4, 0, t);
          if (off > 0.5) { var shirt = new T.Color('#aeb7c6'); f.mTorso.color.copy(shirt); }
          /* jacket cloth */
          if (jt > 56.9) {
            jacketM.visible = true;
            var hold = f.arm.r.wr; hold.getWorldPosition(tmp2); var hp = tmp2.clone();
            var land = ramp(jt, 59.0, 59.8, E.softLand), jm = jt < 57.4 ? 0 : 1;
            var spos = new T.Vector3(hp.x, hp.y + 0.1, hp.z + 0.05); var epos = new T.Vector3(headPos.x - 0.02, 0.16, headPos.z);
            jacketM.position.lerpVectors(spos, epos, land); jacketM.rotation.set(U.lerp(0.4, -Math.PI / 2, land), U.lerp(0.0, 0, land), U.lerp(0.1, 0.0, land) + Math.sin(jt * 6) * 0.02 * (1 - land)); jacketM.scale.setScalar(U.lerp(0.55, 1.0, land));
          }
        }
        if (inRet || t >= 19.5) { show(cast.M1, 1); show(cast.M2, 1); }
        var mw = ramp(t, 19.5, 22.3, E.softInOut);
        f = cast.M1; if (f.group.visible) { var mpos = inRet ? 1 : mw; place(f, U.lerp(5.0, 0.95, mpos), U.lerp(-4.8, -6.6, mpos), U.lerp(-1.5, -0.5, mpos)); var m1 = idle(f, t, { hx: 0.05, lsx: 0.3, lel: 0.6, rsx: 0.1, rel: 0.4 }); if (!inRet && mw < 1) m1 = R.walk(m1, t * 1.7, 0.8 * (1 - mw * 0)); finish(f, m1, 0, t); }
        f = cast.M2; if (f.group.visible) { var mpos2 = inRet ? 1 : U.clamp((mw * 1.25 - 0.25), 0, 1); place(f, U.lerp(6.2, 1.9, mpos2), U.lerp(-5.2, -7.0, mpos2), U.lerp(-1.5, -0.6, mpos2)); var m2 = idle(f, t, { lsx: 0.1, lel: 0.4, rsx: 0.1, rel: 0.4 }); if (!inRet && mpos2 < 1) m2 = R.walk(m2, t * 1.7 + 0.4, 0.8); finish(f, m2, 0, t); }
      }
      /* passers-by (2d-2e) */
      if (!inRet && t < 24) {
        var C1 = cast.C1, C2 = cast.C2, C3 = cast.C3, gone = ramp(t, 21.0, 23.6, E.gentleIn);
        show(C1, 1); place(C1, U.lerp(-1.95, -6, gone), -5.0, 0.6 + 0.4 * gone);
        var pc1 = idle(C1, t, { rsx: 1.1, rel: 2.45, lean: 0.04, hx: 0.12, lsx: 0.2, lel: 0.5 }); if (gone > 0.01) pc1 = R.walk(pc1, t * 1.7, 0.8); finish(C1, pc1, 0.25, t);
        show(C2, 1); place(C2, U.lerp(1.9, 6, gone), U.lerp(-4.3, -5.5, gone), U.lerp(-0.5, -1.5, gone));
        var phoneIn = ramp(t, 12.8, 13.8, E.softLand); var pc2 = idle(C2, t, { rsx: 1.0 * phoneIn + 0.1, rel: 2.45 * phoneIn + 0.3, hz: -0.1 * phoneIn, lsx: 0.1, lel: 0.4, hy: 0.2 * phoneIn }); if (gone > 0.01) pc2 = R.walk(pc2, t * 1.7 + 1, 0.8); finish(C2, pc2, 0, t);
        C2.phone.visible = C2.phoneBox.visible = phoneIn > 0.5 && gone < 0.5; C2.phone.material.opacity = 0.65 + 0.2 * Math.sin(t * 3);
        show(C3, 1); var arrive = ramp(t, 11.9, 14.3, E.softLand); place(C3, U.lerp(-3.8, -2.8, arrive) + gone * -4, U.lerp(-9.5, -7.4, arrive), U.lerp(0.9, 0.3, arrive));
        var pc3 = idle(C3, t, { hx: 0.1, lsx: 0.15, lel: 0.3, rsx: 0.15, rel: 0.4 }); if (arrive < 1 && arrive > 0) pc3 = R.walk(pc3, t * 1.5, 0.8 * (1 - arrive)); if (gone > 0.01) pc3 = R.walk(pc3, t * 1.6, 0.8); finish(C3, pc3, 0, t);
      }
      /* hooded ghost walks away (#4) */
      if (inRet) { dp = deathPath(t); }
    }
    /* ===== 3a / 3b void world ===== */
    else if (t < 40) {
      var dpos = dp, ft = t;
      var cx = function (id, role) { };
      var layout = [['W', -1.05, -4.4, 1.0], ['P1', 1.25, -5.0, -0.85], ['P2', 2.0, -5.5, -1.1], ['M1', 0.95, -6.6, -0.5], ['M2', 1.9, -7.0, -0.6], ];
      layout.forEach(function (L, i) {
        f = cast[L[0]]; show(f, 1); place(f, L[1], L[2], L[3]);
        var p = idle(f, t, { hx: 0.1, lsx: 0.15, lel: 0.4, rsx: 0.15, rel: 0.4 }); if (L[0] === 'W') p = idle(f, t, { lean: 0.05, hx: 0.2, lsx: 0.25, lel: 0.8, rsx: 0.2, rel: 0.7 });
        var d = dist(f, dp), fear = U.clamp(0.22 + 0.78 * Math.exp(-d * d / (2 * 2.2 * 2.2)), 0, 1.0) * (L[0] === 'W' ? 1.35 : 1);
        if (dp.vis === 0 || t < 29.8) fear = 0.18 * ramp(t, 28.5, 31, E.cruise) * (L[0] === 'W' ? 1.5 : 1) + (L[0] === 'W' ? 0.15 : 0);
        finish(f, p, L[0] === 'W' ? 0.7 : 0, t);
        setSoul(f, expl > 0.35, fear, t, (dp.vis ? Math.exp(-d * d / (2 * 1.6 * 1.6)) : 0));
      });
      cast.W.shadow.visible = true;
    }
    /* ===== 3c vignettes ===== */
    else if (t < 48) {
      var vgt = t < 42.8 ? 0 : t < 45.5 ? 1 : 2, amps = [1.0, 0.45, 0.08], amp = amps[vgt];
      var pk = Math.min(Math.abs(t - 41.4), Math.abs(t - 44.2), Math.abs(t - 46.8)), pxm = Math.exp(-pk * pk / 0.5);
      var al = function (f, x, z, hd, a) { show(f, 1); place(f, x, z, hd); finish(f, idle(f, t, { hx: 0.05, lsx: 0.15, lel: 0.5, rsx: 0.12, rel: 0.45 }), 0, t); setSoul(f, true, a * (0.8 + 0.2 * pxm), t, pxm); f.shadow.visible = true; };
      if (vgt === 0) al(cast.P1, 0.0, -4.2, 0.0, amp);
      else if (vgt === 1) al(cast.M1, 0.0, -4.4, 0.0, amp);
      else { al(cast.P2, -0.75, -4.6, 0.1, amp); al(cast.M2, 0.8, -4.6, -0.1, amp); }
      /* the soul amplitude also swells while the figure is close */
    }
    /* ===== END ===== */
    else { }

    /* ===== death ===== */
    if (dp && dp.vis) {
      var d = death; d.group.visible = true; d.group.position.set(dp.x, 0, dp.z); d.body.rotation.set(0, dp.dir, Math.sin(t * 1.3) * 0.025); d.body.position.y = Math.sin(t * 2.1) * 0.03;
      d.scythe.rotation.x = Math.sin(t * 1.7) * 0.05; var sc = 1.0 * (dp.sc || 1); d.group.scale.setScalar(sc);
      var op = dp.a * (t < 40 && t > 29 ? ramp(t, 29, 30.5) * 1 : 1); R.setDeathOpacity(d, op);
      d.rimM.opacity *= 1;
    }
    /* smoke trail from past path */
    smoke.forEach(function (s) {
      var age = 0.22 * (s.k + 1), ts = t - age, ps = deathPath(ts), o = 0;
      if (ps && ps.vis && ((t >= 29 && t < 40) || (t >= 48 && t < 57)) && ((ts >= 29 && ts < 40) || (ts >= 48 && ts < 57))) {
        var h = U.hash(s.k + 1.7), h2 = U.hash(s.k * 3.1 + 0.4);
        s.s.position.set(ps.x + (h - 0.5) * 0.5 + 0.1 * age, 0.25 + age * 0.12 + h2 * 0.35, ps.z + (h2 - 0.5) * 0.4);
        s.s.scale.setScalar(0.7 + age * 0.45); o = 0.42 * (1 - age / 7.6) * Math.min(1, age * 2.5) * (ps.a || 1) * (dp && dp.vis ? 1 : 0.7);
        if (t >= 48) o *= 0.5;
      }
      s.s.material.opacity = Math.max(0, o); s.s.visible = o > 0.003;
    });

    /* ---- lights (police sweep) ---- */
    var lt = ramp(t, 16, 17.5, E.softInOut) * (1 - ramp(t, 26, 27.5)) + (t >= 48 && t < 60.1 ? (ramp(t, 48, 49.5)) * (1 - ramp(t, 59, 60)) : 0);
    info.lights = lt;
    lights.red.intensity = lt * 60 * (0.5 + 0.5 * Math.sin(t * 3.4)); lights.blue.intensity = lt * 60 * (0.5 + 0.5 * Math.sin(t * 3.4 + 3.14159));
    lights.red.position.set(-3 + 2 * Math.sin(t * 1.3), 2, -4); lights.blue.position.set(3 + 2 * Math.sin(t * 1.3 + 2), 2, -4);
    lights.hemi.intensity = U.lerp(1.0, 0.8, expl); lights.rim.intensity = U.lerp(2.2, 5.0, expl);
    lights.hemi.color.set(t < 7 ? 0xb4d2e6 : 0x9fc0d8);
    /* the street at 12-16 is dark: keep key light lower */
    lights.key.intensity = U.lerp(1.3, 0.6, expl);
    /* hooks for the compositor */
    ['P1', 'P2'].forEach(function (id) { var fgr = cast[id]; fgr.head.getWorldPosition(tmp2); tmp2.y += 0.4; info.heads[id] = project(tmp2); });
    if (info.pool) { var pp2 = info.pool; var pr = pp2.r, c = [project(new T.Vector3(pp2.cx + pr, 0, pp2.cz)), project(new T.Vector3(pp2.cx - pr, 0, pp2.cz)), project(new T.Vector3(pp2.cx, 0, pp2.cz + pr * 0.7)), project(new T.Vector3(pp2.cx, 0, pp2.cz - pr * 0.7)), project(new T.Vector3(pp2.cx, 0, pp2.cz))];
      info.poolScr = { x: c[4][0], y: c[4][1], rx: Math.abs(c[0][0] - c[1][0]) / 2, ry: Math.abs(c[2][1] - c[3][1]) / 2 }; }
    if (info.bodyW) { var bx0 = info.bodyW[0], bz0 = info.bodyW[2], e1 = project(new T.Vector3(bx0 + 0.95 - 1.75, 0.1, bz0)), e2 = project(new T.Vector3(bx0 + 0.95 + 0.1, 0.1, bz0)); var rxb = Math.abs(e2[0] - e1[0]) / 2 + 28; info.bodyBox = { x: (e1[0] + e2[0]) / 2, y: (e1[1] + e2[1]) / 2 - 8, rx: rxb, ry: rxb * 0.32 + 34 }; }
    if (t < 24 && t >= 12) { cast.C2.arm.r.wr.getWorldPosition(tmp2); info.phone = project(tmp2); }
    info.shake = shake;
    /* flash / black */
    if (t >= 11.5 && t < 12.3) { info.flash = 1 - ramp(t, 11.5, 11.76, E.accelExit || E.cruise); info.black = t < 11.7 ? 0 : 1 - ramp(t, 12.0, 12.3, E.softInOut); if (t >= 11.7 && t < 12.0) info.black = 1; }
    if (t >= 11.5 && t < 11.7) info.black = 0;
    info.expl = expl;
    /* ---- draw ---- */
    renderer.clear(); renderer.render(plateScene, plateCam); renderer.clearDepth(); renderer.render(scene, cam); renderer.clearDepth(); renderer.render(frontScene, plateCam);
    info.cam = camD;
    return info;
  };
  return { init: init, render: render, project: project, W: W, H: H, canvas: function () { return renderer.domElement; } };
})();
