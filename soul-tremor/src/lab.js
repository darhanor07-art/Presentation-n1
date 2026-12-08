/* Capture-only character lab (index.html?capture=1&lab=1): window.__lab('faces'|'cast'|'hands'|'face:<preset>') -> JPEG data URL. Not used by the film. */
var LAB = (function () {
  var T = THREE, R = RIG, F = FACE, renderer, scene, cam, fig = {};
  var init = function () {
    var cv = document.createElement('canvas'); cv.style.cssText = 'position:fixed;left:0;top:0;width:100px;height:100px;opacity:0.01;pointer-events:none';
    document.body.appendChild(cv);
    renderer = new T.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true, alpha: false });
    renderer.setPixelRatio(1); renderer.autoClear = false; renderer.setClearColor(0x1b2a36, 1); renderer.setScissorTest(true);
    scene = new T.Scene(); cam = new T.PerspectiveCamera(30, 1, 0.05, 50);
    var hemi = new T.HemisphereLight(0x9fc0d8, 0x2a2a30, 1.0); scene.add(hemi);
    var key = new T.DirectionalLight(0xffe6c8, 1.3); key.position.set(0.7, 1.0, 1.4); scene.add(key);
    var rim = new T.DirectionalLight(0x78a8ff, 1.6); rim.position.set(-0.6, 0.5, -1.0); scene.add(rim);
    window.__lab = function (name) { return shoot(name); };
  };
  var cell = function (x, y, w, h, bg) {            /* y from the TOP */
    var yy = renderer.domElement.height - y - h; renderer.setViewport(x, yy, w, h); renderer.setScissor(x, yy, w, h);
    renderer.setClearColor(bg || 0x1b2a36, 1); renderer.clear(); cam.aspect = w / h; cam.updateProjectionMatrix();
  };
  var getFig = function (role, o) { var k = role + JSON.stringify(o || {}); if (!fig[k]) { o = o || {}; o.seed = o.seed || 1; fig[k] = R.make(role, o); scene.add(fig[k].group); fig[k].group.visible = false; } return fig[k]; };
  var hideAll = function () { for (var k in fig) fig[k].group.visible = false; };
  var upd = function (f, p, t) { f.group.updateMatrixWorld(true); R.apply(f, p, t); R.setTone(f, 0); f.shadow.visible = false; f.group.updateMatrixWorld(true); };
  var faces = function () {
    var W = 1500, Hh = 1500; renderer.setSize(W, Hh, false);
    var f = getFig('witness', { lod: 'hi' }); f.group.visible = true; f.face.setLOD(true);
    var list = [['neutral'], ['calm'], ['focused'], ['shock'], ['fear'], ['plead', 'Сендер қалай уайымсыз тұрсыңдар?!'], ['sad'], ['worried', 'Бір кісі биіктен құлап кетті'], ['happy']];
    var cw = W / 3, ch = Hh / 3;
    for (var i = 0; i < 9; i++) {
      var cx = (i % 3) * cw, cy = Math.floor(i / 3) * ch; cell(cx, cy, cw, ch, 0x203543);
      var st = F.state(list[i][0]); if (list[i][1]) st = F.talk(st, 0.55, list[i][1], 0.0, 7.5);
      f.fs = st; var p = R.pose({ hy: [0.25, 0.0, 0.1][i % 3], hx: 0.03 }); upd(f, p, 0.05 + i * 0.001);
      var hp = new T.Vector3(); f.head.getWorldPosition(hp); hp.y += F.HC;
      cam.fov = 26; cam.updateProjectionMatrix(); cam.position.set(hp.x + 0.05, hp.y + 0.01, hp.z + 0.85); cam.lookAt(hp.x, hp.y - 0.005, hp.z); cam.updateMatrixWorld(true);
      renderer.render(scene, cam);
    }
    return renderer.domElement.toDataURL('image/jpeg', 0.92);
  };
  var cast = function () {
    var W = 2700, Hh = 1500; renderer.setSize(W, Hh, false);
    var defs = [['witness'], ['police', { radio: true }], ['police', { notepad: true, skin: '#e0b896', hairCol: '#14100d' }], ['medic'], ['medic', { skin: '#e6bd9c', female: true, hair: 'ponytail', hairCol: '#3a2418', lip: '#c45a60' }], ['woman'], ['oldman'], ['caller'], ['deceased']];
    hideAll(); var figs = defs.map(function (d, i) { var f = getFig(d[0], Object.assign({ seed: i + 1 }, d[1] || {})); f.group.visible = true; return f; });
    for (var row = 0; row < 2; row++) {
      cell(0, row * 750, W, 750, 0x203543);
      figs.forEach(function (f, i) {
        f.group.position.set((i - 4) * 0.9, 0, 0); f.root.rotation.set(0, row ? 0.75 : 0, 0);
        var p = R.pose({ lsz: 0.1, rsz: 0.1, hy: row ? -0.2 : 0 }); if (i === 2) { p.lsx = 0.5; p.lel = 1.2; }
        if (i === 7) { p.rsx = 1.0; p.rel = 1.9; p.rgrip = 0.6; p.hz = 0.1; }
        if (i === 8) p.hy = 0; upd(f, p, 0.05);
      });
      cam.fov = 26; cam.updateProjectionMatrix(); cam.position.set(0, 0.95, 6.0); cam.lookAt(0, 0.93, 0); cam.updateMatrixWorld(true); renderer.render(scene, cam);
    }
    return renderer.domElement.toDataURL('image/jpeg', 0.92);
  };
  var hands = function () {
    var W = 1800, Hh = 1200; renderer.setSize(W, Hh, false);
    var f = getFig('witness', { lod: 'hi' }); hideAll(); f.group.visible = true; var grips = [0, 0.55, 1], cw = W / 3, ch = Hh / 2;
    for (var row = 0; row < 2; row++) for (var i = 0; i < 3; i++) {
      cell(i * cw, row * ch, cw, ch, 0x203543);
      var p = R.pose({ lsx: 1.3, lel: 0.5, lsz: 0.12, lgrip: grips[i], lhx: 0 }); f.fs = F.state('focused'); upd(f, p, 0.05);
      var hp = new T.Vector3(); f.arm.l.wr.getWorldPosition(hp); hp.y -= 0.03;
      cam.fov = 28; cam.updateProjectionMatrix();
      if (row === 0) cam.position.set(hp.x - 0.4, hp.y + 0.05, hp.z + 0.08); else cam.position.set(hp.x + 0.2, hp.y + 0.12, hp.z + 0.36);
      cam.lookAt(hp.x, hp.y, hp.z + 0.04); cam.updateMatrixWorld(true); renderer.render(scene, cam);
    }
    return renderer.domElement.toDataURL('image/jpeg', 0.92);
  };
  var shoot = function (name) { if (name === 'faces') return faces(); if (name === 'cast') return cast(); if (name === 'hands') return hands(); throw new Error('lab: ' + name); };
  return { init: init, shoot: shoot };
})();
