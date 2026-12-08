/* 3D smartphone with an emissive CanvasTexture screen: dial pad (1-0-3 typed on the cue times) -> call screen. Screen state is a pure function of t. */
var PHONE = (function () {
  var T = THREE, U = UT, W = 0.074, H = 0.152, FONT = 'RC, "Roboto Condensed", Arial Narrow, sans-serif';
  var rr = function (x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); };
  var make = function () {
    var g = new T.Group(), sh = new T.Shape(), r = 0.011, x0 = -W / 2, y0 = -H / 2;
    sh.moveTo(x0 + r, y0); sh.lineTo(x0 + W - r, y0); sh.quadraticCurveTo(x0 + W, y0, x0 + W, y0 + r); sh.lineTo(x0 + W, y0 + H - r); sh.quadraticCurveTo(x0 + W, y0 + H, x0 + W - r, y0 + H); sh.lineTo(x0 + r, y0 + H); sh.quadraticCurveTo(x0, y0 + H, x0, y0 + H - r); sh.lineTo(x0, y0 + r); sh.quadraticCurveTo(x0, y0, x0 + r, y0);
    var geo = new T.ExtrudeGeometry(sh, { depth: 0.007, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelSegments: 2, curveSegments: 8 }); geo.translate(0, 0, -0.0035);
    var body = new T.Mesh(geo, new T.MeshStandardMaterial({ color: 0x15171c, roughness: 0.35, metalness: 0.2, emissive: new T.Color(0x15171c), emissiveIntensity: 0.4 })); g.add(body);
    var cv = document.createElement('canvas'); cv.width = 360; cv.height = 740; var tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
    var scr = new T.Mesh(new T.PlaneGeometry(W - 0.007, H - 0.01), new T.MeshBasicMaterial({ map: tex })); scr.position.z = 0.0048; g.add(scr);
    var glow = new T.Sprite(new T.SpriteMaterial({ map: window.RIG && RIG.getGlow(), color: 0x9fd8ff, blending: T.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.0 })); glow.scale.set(0.45, 0.45, 1); glow.position.z = 0.03; g.add(glow);
    return { g: g, cv: cv, cx: cv.getContext('2d'), tex: tex, key: '', glow: glow, body: body };
  };
  var KEYS = [['1', ''], ['2', 'ABC'], ['3', 'DEF'], ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'], ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'], ['*', ''], ['0', '+'], ['#', '']];
  var draw = function (ph, t) {
    var P = TL.P, taps = P.taps, typed = 0, pressed = -1, i;
    for (i = 0; i < 3; i++) if (t >= taps[i]) { typed = i + 1; if (t - taps[i] < 0.2) pressed = [0, 10, 2][i]; }
    var callT = t - P.call, calling = callT > 0.14, callPress = callT > 0 && callT < 0.14, sec = calling ? Math.floor(Math.max(0, t - P.call - 0.6)) : 0, dots = Math.floor(t * 2.5) % 4;
    var key = [typed, pressed, calling ? 1 : callPress ? 2 : 0, sec, calling ? dots : 0].join('|'); if (key === ph.key) return; ph.key = key;
    var x = ph.cx, w = 360, h = 740; x.clearRect(0, 0, w, h);
    if (!calling) {
      var g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#121821'); g.addColorStop(1, '#0a0d12'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = '#d6dde6'; x.font = '700 22px ' + FONT; x.textAlign = 'left'; x.fillText('21:07', 24, 38); x.textAlign = 'right'; x.fillText('▮▮▮ 5G', w - 24, 38);
      x.textAlign = 'center'; x.fillStyle = '#ffffff'; x.font = '400 76px ' + FONT; var num = '103'.slice(0, typed); x.fillText(num, w / 2, 150);
      x.fillStyle = '#6f7d8e'; x.font = '400 24px ' + FONT; if (!typed) x.fillText('Нөмірді теріңіз', w / 2, 140);
      for (i = 0; i < 12; i++) {
        var cx = 70 + (i % 3) * 110, cy = 230 + Math.floor(i / 3) * 100, on = i === pressed;
        x.fillStyle = on ? '#4a90e2' : '#1f2833'; x.beginPath(); x.arc(cx, cy, 40, 0, 6.2832); x.fill();
        x.fillStyle = '#fff'; x.font = '400 46px ' + FONT; x.fillText(KEYS[i][0], cx, cy + 12); x.fillStyle = '#8b98a8'; x.font = '700 13px ' + FONT; if (KEYS[i][1]) x.fillText(KEYS[i][1], cx, cy + 32);
      }
      x.fillStyle = callPress ? '#1fb855' : '#2fd36a'; x.beginPath(); x.arc(w / 2, 660, 44, 0, 6.2832); x.fill();
      x.fillStyle = '#fff'; x.beginPath(); x.moveTo(w / 2 - 14, 668); x.quadraticCurveTo(w / 2 - 16, 646, w / 2 - 6, 644); x.lineTo(w / 2 + 2, 654); x.lineTo(w / 2 - 4, 662); x.quadraticCurveTo(w / 2 + 2, 672, w / 2 + 10, 676); x.lineTo(w / 2 + 16, 670); x.lineTo(w / 2 + 24, 676); x.quadraticCurveTo(w / 2 + 22, 686, w / 2 + 12, 686); x.quadraticCurveTo(w / 2 - 8, 686, w / 2 - 14, 668); x.fill();
    } else {
      var g2 = x.createLinearGradient(0, 0, 0, h); g2.addColorStop(0, '#16324f'); g2.addColorStop(1, '#0a1624'); x.fillStyle = g2; x.fillRect(0, 0, w, h);
      x.fillStyle = '#d6dde6'; x.font = '700 22px ' + FONT; x.textAlign = 'left'; x.fillText('21:07', 24, 38); x.textAlign = 'right'; x.fillText('▮▮▮ 5G', w - 24, 38);
      x.textAlign = 'center'; x.fillStyle = '#3d6fa3'; x.beginPath(); x.arc(w / 2, 190, 70, 0, 6.2832); x.fill(); x.fillStyle = '#fff'; x.fillRect(w / 2 - 12, 150, 24, 80); x.fillRect(w / 2 - 40, 178, 80, 24);
      x.fillStyle = '#e8f1fb'; x.font = '700 44px ' + FONT; x.fillText('Жедел жәрдем', w / 2, 330);
      x.fillStyle = '#ffffff'; x.font = '900 110px ' + FONT; x.fillText('103', w / 2, 440);
      x.fillStyle = '#9fc3e6'; x.font = '400 30px ' + FONT; x.fillText('Қоңырау шалынуда' + '...'.slice(0, dots), w / 2, 500);
      x.fillStyle = '#ffffff'; x.font = '400 40px ' + FONT; x.fillText('00:0' + Math.min(9, sec + 1), w / 2, 560);
      x.fillStyle = '#e5483f'; x.beginPath(); x.arc(w / 2, 660, 44, 0, 6.2832); x.fill(); x.fillStyle = '#fff'; x.save(); x.translate(w / 2, 662); x.rotate(2.35); rr(x, -26, -6, 52, 12, 6); x.fill(); x.restore();
    }
    ph.tex.needsUpdate = true;
  };
  return { make: make, draw: draw };
})();
