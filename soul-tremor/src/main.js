/* boot: decode assets + fonts, expose window.__render(t); live playback with requestAnimationFrame unless ?capture=1 */
(function () {
  var capture = /[?&]capture=1/.test(location.search), imgs = {}, glc = document.createElement('canvas'), out = document.getElementById('stage');
  var loadImg = function (k, src) { return new Promise(function (res, rej) { var im = new Image(); im.onload = function () { (im.decode ? im.decode() : Promise.resolve()).then(function () { imgs[k] = im; res(); }, function () { imgs[k] = im; res(); }); }; im.onerror = function () { rej(new Error('img ' + k)); }; im.src = src; }); };
  var sample = 'Әәғқңөұүһі ӘҒҚҢӨҰҮҺІ Неге 102 «»“”…—?!';
  var fits = function () { var f = [], F = document.fonts; ['900 100px RC', '700 44px RC', '400 40px RC'].forEach(function (s) { f.push(F.load(s, sample)); }); return Promise.all(f); };
  var A = window.__ASSETS || {};
  Promise.all(Object.keys(A).map(function (k) { return loadImg(k, A[k]); }).concat([fits()])).then(function () {
    SCN.init(imgs, glc); window.__glcanvas = glc; CMP.init(glc, out);
    window.__render = function (t) { var info = SCN.render(t); CMP.draw(t, info); return true; };
    if (/[?&]lab=1/.test(location.search)) LAB.init();
    window.__dur = TL.DUR; window.__render(0); document.body.dataset.ready = '1';
    if (!capture) {
      var fit = function () { var s = Math.min(innerWidth / 1080, innerHeight / 1920); out.style.width = 1080 * s + 'px'; out.style.height = 1920 * s + 'px'; }; fit(); addEventListener('resize', fit);
      var t0 = null, loop = function (now) { if (t0 === null) t0 = now; window.__render(((now - t0) / 1000) % TL.DUR); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
    }
  }).catch(function (e) { document.body.dataset.err = String(e && e.stack || e); console.error(e); });
})();
