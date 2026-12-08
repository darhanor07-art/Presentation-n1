/* Shared timeline (v3, 82 s): shot table, texts, cues. Used by the browser (classic script) and by build/audio.js (node). Every time in scene / compositor / audio comes from here. */
var TL = (function () {
  var DUR = 82, FPS = 30;
  /* shot windows [t0, t1] */
  var T = {
    hook: [0, 6.5], roof: [6.5, 9], fall: [9, 11], flash: [11, 11.5], wide: [11.5, 16], phone: [16, 18], ear: [18, 21.5], arrive: [21.5, 24.2], talk: [24.2, 31],
    legs: [31, 33.5], fist: [33.5, 36.5], face: [36.5, 40], mid: [40, 44], voidA: [44, 50], voidB: [50, 58], pass: [58, 66], ret: [66, 78], end: [78, 82]
  };
  var plateOf = { hook: 'st_close', roof: 'roof', fall: 'building', flash: 'building', wide: 'st_main', phone: 'st_close', ear: 'st_side', arrive: 'st_high', talk: 'st_right', legs: 'st_low', fist: 'st_side', face: 'st_facade',
    mid: 'st_main', voidA: 'void', voidB: 'void', pass: 'police', ret: 'st_main', end: 'void' };
  var ids = { hook: '1', roof: '2a', fall: '2b', flash: '2c', wide: '2d', phone: '2e-1', ear: '2e-2', arrive: '2f', talk: '2g', legs: '2h-legs', fist: '2h-fist', face: '2h-face', mid: '2i', voidA: '3a', voidB: '3b', pass: '3c', ret: '4', end: 'end' };
  var shots = Object.keys(T).map(function (k) { return { id: ids[k], key: k, t0: T[k][0], t1: T[k][1], plate: plateOf[k] }; });
  var P = { impact: 11.0, call: 17.3, answer: 18.35, release: 70.7, covered: 74.0, taps: [16.2, 16.6, 17.0], hits: [34.35, 35.15] };
  /* death: approach in voidA, slow pass in voidB, three passes in 3c, ghost leaving in 4 */
  var D = { approach: [44.2, 50.3], pass: [50.5, 57.6], x0: 2.6, x1: -2.6, z: -5.3, passes: [59.0, 61.8, 64.4], ghost: [73.4, 78.0] };
  /* civilians' souls: double thump + colour shift while Death is closest. x = world x of the figure */
  var S = { period: 0.95, sigma: 0.85, civ: { C2: 1.95, C3: 1.15, W: -1.0, C1: -1.6 } };
  var soulTp = function (id) { return D.pass[0] + (D.x0 - S.civ[id]) / (D.x0 - D.x1) * (D.pass[1] - D.pass[0]); };
  var soulClose = function (id, t) { var sp = (D.x0 - D.x1) / (D.pass[1] - D.pass[0]), dx = (t - soulTp(id)) * sp; return Math.exp(-dx * dx / (2 * S.sigma * S.sigma)); };
  var soulThumps = function () {
    var out = [], id, k;
    for (id in S.civ) { var tp = soulTp(id); for (k = -2; k <= 2; k++) [0, 0.3].forEach(function (o, j) { var tt = tp + k * S.period + o, c = soulClose(id, tt); if (c > 0.25) out.push([tt, c * (j ? 0.7 : 1)]); }); }
    return out.sort(function (a, b) { return a[0] - b[0]; });
  };
  /* big lines: blur = max background blur (px) while the line is up; yc/size/dk optional */
  var big = [
    { t0: 0.4,  t1: 3.5,  text: 'Неге адам көз алдыңда қайтыс болғанда', blur: 0, yc: 0.2, size: 88, dk: 0.1 },
    { t0: 3.6,  t1: 6.4,  text: 'денең қалтырап, аяқ-қолың дірілдейді?', blur: 0, yc: 0.2, size: 88, dk: 0.1 },
    { t0: 38.0, t1: 40.0, text: 'Сендер қалай уайымсыз тұрсыңдар?!', color: '#ffb347', blur: 0, yc: 0.2, size: 88, dk: 0.1 },
    { t0: 40.3, t1: 43.7, text: 'Тым құрығанда бетін жауып қойсаңдаршы!', color: '#ffb347', blur: 4, yc: 0.2, size: 92, dk: 0.12 },
    { t0: 44.4, t1: 46.2, text: 'Себебі…', blur: 4, yc: 0.2, size: 88, dk: 0.1 },
    { t0: 46.3, t1: 50.0, text: 'Жан алатын періште — Әзірейіл адамның қасынан өткенде…', blur: 4, yc: 0.2, size: 88, dk: 0.1 },
    { t0: 50.3, t1: 53.8, text: '…жан оның ізін сезеді.', blur: 3, yc: 0.2, size: 88, dk: 0.1 },
    { t0: 54.0, t1: 57.8, text: '“Маған келіп тұр екен” деп қалтырайды.', blur: 3, yc: 0.2, size: 88, dk: 0.1 },
    { t0: 58.2, t1: 61.0, text: 'Ал полиция мен дәрігерлердің жаны…', blur: 4, yc: 0.2, size: 88, dk: 0.1 },
    { t0: 61.2, t1: 65.8, text: '…мұндай жерлерде жүре-жүре бірте-бірте үйренеді.', blur: 4, yc: 0.2, size: 88, dk: 0.1 },
    { t0: 66.4, t1: 69.6, text: 'Олар қатыгез емес.', blur: 0, yc: 0.2, size: 92, dk: 0.12 },
    { t0: 70.0, t1: 75.5, text: 'Олардың жаны жай ғана үйреніп кеткен.', blur: 0, yc: 0.2, size: 92, dk: 0.12 },
    { t0: 78.5, t1: 81.5, text: 'Ал сенің жаның әлі сезеді.', blur: 6, last: true }
  ];
  var captions = [
    { t0: 18.4, t1: 21.4, text: 'Алло, жедел жәрдем? Бір кісі биіктен құлап кетті! Тезірек келіңіздерші!', y: 1480, size: 44 },
    { t0: 33.7, t1: 36.4, text: 'Тоқтата алмайды.', y: 1500 }
  ];
  var counters = [
    { t0: 58.6, t1: 60.9, text: '1-ші рет' },
    { t0: 61.4, t1: 63.5, text: '10-шы рет' },
    { t0: 63.8, t1: 65.9, text: '100-ші рет' }
  ];
  var bubbles = [
    { t0: 24.4, t1: 26.0, text: 'Тоғызыншы қабаттан құлапты.', who: 'P1' },
    { t0: 26.1, t1: 27.8, text: 'Куәгерлерден түсініктеме аламыз.', who: 'P2' },
    { t0: 27.9, t1: 29.7, text: 'Тергеу тобына хабарладым, жиырма минутта келеді.', who: 'P1' },
    { t0: 29.8, t1: 31.0, text: 'Жарайды. Аумақты қоршап қояйық.', who: 'P2' }
  ];
  var title = { t0: 79.4, t1: 82, text: 'Жан сезеді' };
  /* audio cues */
  var audio = {
    heartbeat: [[0, 6.5, 66, 88], [11.6, 40, 80, 104], [66, 78, 84, 100]],
    wind: [6.5, 9.2],
    fall: { whoosh0: 9.2, impact: P.impact },
    siren: [20.5, 32],
    deathPasses: [47.5, 53.9, D.passes[0], D.passes[1], D.passes[2], 75.0],
    dtmf: [[P.taps[0], 1], [P.taps[1], 0], [P.taps[2], 3]],
    call: P.call, answer: P.answer, ringback: [17.4, 18.3],
    thuds: P.hits,
    soulThumps: soulThumps(),
    cloth: P.release - 0.35,
    swell: [78, 82]
  };
  var MID = 40;                 /* the MIDDLE FRAME: st_main camera of #2i is identical in #4 */
  return { DUR: DUR, FPS: FPS, T: T, P: P, D: D, S: S, shots: shots, big: big, captions: captions, counters: counters, bubbles: bubbles, title: title, audio: audio, MID: MID, soulTp: soulTp, soulClose: soulClose };
})();
if (typeof module !== 'undefined') module.exports = TL;
