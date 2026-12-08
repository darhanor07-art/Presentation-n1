/* eases (copied from motionmaxxing runtime/motion.js) + small helpers. Everything is a pure function of its inputs. */
var UT = (function () {
  var powerOut = function (p) { return function (t) { return 1 - Math.pow(1 - t, p); }; };
  var powerIn = function (p) { return function (t) { return Math.pow(t, p); }; };
  var expoOut = function (k) { var d = 1 - Math.exp(-k); return function (t) { return (1 - Math.exp(-k * t)) / d; }; };
  var spring = function (c, om) { var f = function (t) { return 1 - Math.exp(-c * t) * (Math.cos(om * t) + (c / om) * Math.sin(om * t)); }; var n = f(1); return function (t) { return f(t) / n; }; };
  var smoothP = function (p) { return function (t) { var a = Math.pow(t, p), b = Math.pow(1 - t, p); return a / (a + b); }; };
  var guard = function (f) { return function (t) { return t <= 0 ? 0 : t >= 1 ? 1 : f(t); }; };
  var EASE = {
    popOver: guard(spring(2.67, 4.36)), softLand: guard(expoOut(3.41)), whip: guard(powerOut(2.52)), glide: guard(powerOut(1.7)),
    cruise: guard(function (t) { return t; }), softInOut: guard(smoothP(1.42)), gentleIn: guard(powerIn(2.07)),
    accelExit: guard(powerIn(2.6)), crashOut: guard(powerIn(3.97))
  };
  var clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  var lerp = function (a, b, k) { return a + (b - a) * k; };
  var ramp = function (t, a, b, e) { return (e || EASE.cruise)(clamp((t - a) / (b - a), 0, 1)); };   /* 0 before a, 1 after b */
  /* scalar keyframes [[t,v],...]; e = ease per segment */
  var K = function (t, keys, e) {
    if (t <= keys[0][0]) return keys[0][1]; var n = keys.length;
    if (t >= keys[n - 1][0]) return keys[n - 1][1];
    for (var i = 0; i < n - 1; i++) if (t < keys[i + 1][0]) { var a = keys[i], b = keys[i + 1]; return lerp(a[1], b[1], (e || EASE.softInOut)((t - a[0]) / (b[0] - a[0]))); }
    return keys[n - 1][1];
  };
  /* seeded PRNG */
  var rng = function (seed) { var s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  /* deterministic smooth-ish 1D noise from t (sum of incommensurate sines), seed picks phases */
  var wob = function (t, seed, f) {
    f = f || 1;
    return (Math.sin(t * 6.1 * f + seed * 12.9898) + Math.sin(t * 9.7 * f + seed * 78.233) * 0.7 + Math.sin(t * 15.3 * f + seed * 37.719) * 0.45) / 2.15;
  };
  var hash = function (n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  return { EASE: EASE, clamp: clamp, lerp: lerp, ramp: ramp, K: K, rng: rng, wob: wob, hash: hash };
})();
