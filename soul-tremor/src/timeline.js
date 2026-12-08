/* Shared timeline: shot table, texts, audio cues. Used by the browser (classic script) and by build/audio.js (node). */
var TL = (function () {
  var DUR = 64, FPS = 30;
  var shots = [
    { id: '1',  t0: 0,    t1: 7,    plate: 'street'   },
    { id: '2a', t0: 7,    t1: 9.5,  plate: 'roof'     },
    { id: '2b', t0: 9.5,  t1: 11.5, plate: 'building' },
    { id: '2c', t0: 11.5, t1: 12,   plate: 'building' },
    { id: '2d', t0: 12,   t1: 16,   plate: 'street'   },
    { id: '2e', t0: 16,   t1: 22,   plate: 'street'   },
    { id: '2f', t0: 22,   t1: 27,   plate: 'police'   },
    { id: '3a', t0: 27,   t1: 33,   plate: 'void'     },
    { id: '3b', t0: 33,   t1: 40,   plate: 'void'     },
    { id: '3c', t0: 40,   t1: 48,   plate: 'police'   },
    { id: '4',  t0: 48,   t1: 60,   plate: 'police'   },
    { id: 'end', t0: 60,  t1: 64,   plate: 'void'     }
  ];
  /* big lines: blur = max background blur (px) while the line is up */
  var big = [
    { t0: 0.4,  t1: 3.5,  text: 'Неге адам көз алдыңда қайтыс болғанда', blur: 14 },
    { t0: 3.6,  t1: 6.9,  text: 'денең қатып, аяқ-қолың дірілдейді?', blur: 14 },
    { t0: 22.4, t1: 24.6, text: 'Сендер қалай бұлай тұрсыңдар?!', color: '#ffb347' , blur: 6, yc: 0.2, size: 92, dk: 0.12 },
    { t0: 24.8, t1: 26.9, text: 'Тым құрығанда бетін жауып қойсаңдаршы!', color: '#ffb347' , blur: 6, yc: 0.2, size: 92, dk: 0.12 },
    { t0: 27.3, t1: 29.0, text: 'Себебі…' , blur: 4, yc: 0.2, size: 88, dk: 0.1 },
    { t0: 29.1, t1: 32.9, text: 'Жан алатын періште — Әзірейіл адамның қасынан өткенде…' , blur: 4, yc: 0.2, size: 88, dk: 0.1 },
    { t0: 33.2, t1: 36.6, text: '…жан оның ізін сезеді.' , blur: 4, yc: 0.2, size: 88, dk: 0.1 },
    { t0: 36.8, t1: 39.9, text: '“Маған келіп тұр екен” деп қалтырайды.' , blur: 4, yc: 0.2, size: 88, dk: 0.1 },
    { t0: 40.2, t1: 43.0, text: 'Ал полиция мен дәрігерлердің жаны…' , blur: 4, yc: 0.2, size: 88, dk: 0.1 },
    { t0: 43.4, t1: 47.8, text: '…мұндай жерлерде жүре-жүре бірте-бірте үйренеді.' , blur: 4, yc: 0.2, size: 88, dk: 0.1 },
    { t0: 48.4, t1: 51.6, text: 'Олар қатыгез емес.' , blur: 6, yc: 0.2, size: 92, dk: 0.12 },
    { t0: 52.0, t1: 56.6, text: 'Олардың жаны жай ғана үйреніп кеткен.' , blur: 6, yc: 0.2, size: 92, dk: 0.12 },
    { t0: 60.5, t1: 63.5, text: 'Ал сенің жаның әлі сезеді.', blur: 6, last: true }
  ];
  var captions = [
    { t0: 12.4, t1: 15.8, text: 'Біреу 102 мен 103-ке қоңырау шалды.' },
    { t0: 17.4, t1: 21.8, text: 'Куәгердің аяқ-қолы дірілдеп, тоқтамайды.' }
  ];
  var counters = [
    { t0: 40.6, t1: 43.0, text: '1-ші рет' },
    { t0: 43.5, t1: 45.6, text: '10-шы рет' },
    { t0: 45.8, t1: 47.9, text: '100-ші рет' }
  ];
  var bubbles = [
    { t0: 18.0, t1: 20.4, text: 'Кеше матчты көрдің бе?', who: 'P1' },
    { t0: 20.0, t1: 22.4, text: 'Иә, соңғы минутта гол соқты ғой.', who: 'P2' }
  ];
  var title = { t0: 61.4, t1: 64, text: 'Жан сезеді' };
  /* audio cues */
  var audio = {
    heartbeat: [[0, 7, 66, 88], [16, 27, 82, 104], [48, 60, 84, 100]],
    wind: [7, 9.7],
    fall: { whoosh0: 9.7, impact: 11.5 },
    siren: [16, 27.5],
    deathPasses: [30.2, 36.0, 41.4, 44.2, 46.8, 50.5],
    swell: [60, 64]
  };
  var MID = 24.5;                 /* the middle frame time: camera of #2f at this instant is reused for #4 */
  return { DUR: DUR, FPS: FPS, shots: shots, big: big, captions: captions, counters: counters, bubbles: bubbles, title: title, audio: audio, MID: MID };
})();
if (typeof module !== 'undefined') module.exports = TL;
