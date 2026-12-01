/* scenes.js — the 10 pages of «Тоқтамайтын жаңбыр», v2 (see ../SCENARIO.md; all texts verbatim).
   Scene = {id,len(VH),keys[],tr (HANDOFF transition to the next page),draw(c,p,t,s,X),windows[],items[],grade}.
   p = local progress (can overshoot 0..1 slightly inside transitions). Everything is a pure function of (p,t,s) + the three interaction states.
   X.* geometry (cup, hood, boot, pz, nameP, glare, lamp, fig, pupil) is published for the handoff transitions in engine.js.
   EYE RULE: an eye window exists exactly three times: page 2 (Merey open->half->closed), page 6 (Sanzhar), page 9 (the pair).
   Page 8's look to the reader is a large PANEL (merey_turn), not an eye window. Other inserts ride the scroll and show NON-eye crops. */
(function () {
  const MS = window.MS; MS.scenes = [];
  const { lerp, eo, sm, clamp, TAU } = MS.m, E = MS.ease;
  const W = () => MS.V.W, H = () => MS.V.H, U = () => MS.V.u;

  /* parallax layer: par = how fast it travels over the page (0 far .. 1 near); zoom leaves room so no edge shows */
  const L = (c, key, p, par, o) => MS.layer(c, key, Object.assign({ z: 1 + par * .3, dy: (.5 - clamp(p, -.2, 1.2)) * par * .3 * H() }, o));
  /* window riding the scroll (eye windows). */
  const ride = o => (p, X, len) => ({ cx: o.x0 + (p - o.p0) * len * (o.dx || 0), cy: o.y0 - (p - o.p0) * len * o.rise, w: o.w, ar: o.ar, rot: o.rot || 0 });
  /* repeated reel bursts (inserts) */
  const reel = o => {
    const st = p => { const q = clamp((p - o.p0) / (o.p1 - o.p0)), n = Math.min(o.n - 1, Math.floor(q * o.n)); return { n, fr: q * o.n - n }; };
    return {
      on: p => { if (p < o.p0 || p >= o.p1) return false; const s = st(p), f = s.fr - (o.ph || 0); return f >= 0 && f < o.duty; },
      rect: (p, X, len) => { const s = st(p), per = (o.p1 - o.p0) / o.n * len, f = Math.max(0, s.fr - (o.ph || 0)), k = s.n + (o.off || 0); return { cx: o.xs[k % o.xs.length], cy: o.ys[k % o.ys.length] - f * per * o.rise, w: o.w, ar: o.ar, rot: o.rots ? o.rots[k % o.rots.length] : 0 }; }
    };
  };
  const ins = (id, p0, p1, x, y, w, ar, content) => Object.assign({ id, content }, reel({ n: 1, p0, p1, duty: .75, xs: [x], ys: [y], w, ar, rise: 1.65, rots: [x < .5 ? -2 : 2] }));
  /* crop (cx,cy centre, fw width, 0..1 of the image) cover-drawn into the window rect R (c is translated to the window centre) */
  const crop = (c, key, cx, cy, fw, R, under) => {
    const img = MS.img(key); if (under) { c.fillStyle = under; c.fillRect(-R.w / 2, -R.h / 2, R.w, R.h); }
    const sw = img.width * fw, sh = Math.min(img.height, sw * R.h / R.w), sw2 = sh * R.w / R.h;
    const sx = clamp(cx * img.width - sw2 / 2, 0, img.width - sw2), sy = clamp(cy * img.height - sh / 2, 0, img.height - sh);
    c.drawImage(img, sx, sy, sw2, sh, -R.w / 2, -R.h / 2, R.w, R.h);
  };
  const full = (c, key, R, z) => MS.coverInto(c, MS.img(key), -R.w / 2, -R.h / 2, R.w, R.h, z || 1.03, 0, 0);
  const bump = (x, a, b) => sm((x - a) / (b - a)) * (1 - sm((x - b) / (b - a)));
  const warm = '255,226,150', cold = '184,212,240';
  const fall = (c, x, y, r, a) => { c.fillStyle = 'rgba(226,238,250,' + a + ')'; c.beginPath(); c.ellipse(x, y, r * .8, r * 1.25, 0, 0, TAU); c.fill(); };

  /* ---------- 1 · Хук — «Ал егер…?» ---------- */
  MS.scenes.push({
    id: 'hook', len: 4.2, tr: 'drop', keys: ['hook_sky', 'hook_city', 'hook_roofs'], grade: { bloom: .45 },
    draw(c, p, t, s, X) {
      const h = H(), w = W(), u = U();
      // cold open: black, one drop falls (time on load / scroll 0..0.06), splash ring; then the camera drops through the cloud (sky slides in from the top, whip)
      const ph = Math.max(clamp((t - MS.t0()) / 1.0, 0, 1.5), p / .06), fl = clamp(ph), ring = clamp((ph - 1) / .5), wv = E.whip(clamp((p - .07) / .1)), inv = 1 - wv;
      c.fillStyle = '#05080c'; c.fillRect(0, 0, w, h);
      if (wv < 1) {
        const dy = lerp(-.04 * h, .6 * h, E.gentleIn(fl));
        if (fl < 1) { const g = c.createLinearGradient(0, dy - .12 * h, 0, dy); g.addColorStop(0, 'rgba(180,206,232,0)'); g.addColorStop(1, 'rgba(214,230,246,.8)'); c.fillStyle = g; c.fillRect(w * .5 - 1.6 * u, dy - .12 * h, 3.2 * u, .12 * h); fall(c, w * .5, dy, 5 * u, .98); MS.glow(c, w * .5, dy, 26 * u, '170,200,235', .35, 'lighter'); }
        if (ring > 0 && ring < 1) { for (let j = 0; j < 3; j++) { const k = clamp(ring - j * .16); if (k <= 0) continue; c.strokeStyle = 'rgba(180,206,232,' + (.75 * (1 - k) * (1 - j * .25)) + ')'; c.lineWidth = Math.max(1, (3 - j) * u); c.beginPath(); c.ellipse(w * .5, .6 * h, (.04 + .3 * E.softLand(k)) * w, (.04 + .3 * E.softLand(k)) * w * .26, 0, 0, TAU); c.stroke(); } }
      }
      if (wv > 0) {
        c.save(); c.translate(0, -inv * h * .5); L(c, 'hook_sky', p, .15, { z: 1.14 }); c.restore();
        c.save(); c.globalAlpha = 1; MS.rain(c, t, s, { id: 'h1', layers: [0], k: .9, ang: 11, scroll: .15, alpha: .8 * wv }); c.restore();
        c.save(); c.translate(0, inv * h * .3); L(c, 'hook_city', p, .45, { z: 1.22 }); MS.mist(c, t, s, { y: .64, h: .3, par: .4, vx: 7, alpha: .38 }); c.restore();
        c.save(); c.translate(0, inv * h * .6); L(c, 'hook_roofs', p, 1.0, { z: lerp(1.28, 1.42, eo(p)) }); c.restore();
        MS.rain(c, t, s, { id: 'h1', layers: [1, 2], ang: 13, scroll: .5, alpha: wv });
      }
    },
    items: [
      { type: 'title', text: 'Тоқтамайтын жаңбыр', at: 1.15, b: .05, x: .5, y: .42, w: .92, par: 0 },
      { type: 'hint', cls: 'arrow', text: 'төмен айналдырыңыз', at: 2.1, b: .03, once: true, x: .5, y: .9, w: .6, par: 0 },
      { type: 'cap', text: 'Бұл қалада жаңбыр бұлттан жаумайды.', a: .24, b: .98, x: .5, y: .085, w: .8, par: 0 },
      { type: 'cap', text: 'Ол біреуді бүкіл қала ұмытқанда басталады.', a: .38, b: .98, x: .5, y: .2, w: .8, par: 0 },
      { type: 'cap', text: 'Жаңбыр үшінші тәулік тоқтамай жауып тұр.', a: .52, b: .98, x: .5, y: .325, w: .8, par: 0 },
      { type: 'cap', cls: 'big', text: 'Ал егер бұл жаңбыр — сен үшін жауып тұрса ше?', a: .68, b: .98, x: .5, y: .58, w: .92, par: 0 }
    ]
  });

  /* ---------- 2 · Ас үй — «Бір-ақ кесе» ---------- */
  const GL = { x0: .12, x1: .88, y0: .08, y1: .58 };
  const WRITE = 'Мен осындамын';
  MS.scenes.push({
    id: 'kitchen', len: 3.8, tr: 'cup', keys: ['kitchen_bg', 'merey_table', 'mother_hand', 'eye_merey_closed', 'eye_merey_half', 'eye_merey_open'], grade: { bloom: .5 },
    draw(c, p, t, s, X) {
      const w = W(), h = H(), u = U();
      const map = L(c, 'kitchen_bg', p, .2, { z: 1.1 });
      const gx = map.x(GL.x0), gy = map.y(GL.y0), gw = map.x(GL.x1) - gx, gh = map.y(GL.y1) - gy;
      c.save(); c.beginPath(); c.rect(gx, gy, gw, gh); c.clip();
      MS.rain(c, t, s, { id: 'k2', layers: [0, 1], k: .6, ang: 9, alpha: .6, scroll: .1 });
      c.restore();
      // the glass: fog + Merey's finger writing (scroll-driven, letter by letter) + the reader's wipes
      MS.glassFog(c, { x: gx, y: gy, w: gw, h: gh }, { t, dens: .5 + .32 * sm((p - .12) / .3), text: WRITE, n: WRITE.length * clamp((p - .4) / .26), size: .105, ty: .64, over: sm((p - .8) / .14), drip: clamp((p - .7) / .2) });
      MS.glassDrops(c, t, s, { id: 'k2', p, n: 14, refract: true, size: 1.1, box: { x: gx, y: gy, w: gw, h: gh } });
      // the ONE cup: steam
      const cx = map.x(.64), cy = map.y(.715), cr = map.dw * .085; X.cup = { x: cx, y: map.y(.735), r: cr };
      c.save(); c.lineCap = 'round'; for (let i = 0; i < 4; i++) {
        const ph = (t * .32 + i * .27) % 1, x0 = cx + (i - 1.5) * cr * .38; c.strokeStyle = 'rgba(226,232,238,' + (.32 * Math.sin(Math.PI * ph)) + ')'; c.lineWidth = (3.2 - ph * 1.6) * u; c.beginPath();
        for (let k = 0; k <= 12; k++) { const q = k / 12, y = cy - q * cr * 3.4 * (.6 + ph * .5), x = x0 + Math.sin(q * 5 + t * 1.4 + i * 2) * cr * .22 * q; k ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
      } c.restore();
      MS.glow(c, w * .5, h * .83, w * .35, '242,194,48', .1, 'screen');
      MS.sprite(c, 'merey_table', { x: map.x(.30), y: map.y(1.0), h: map.dh * .62, ax: .5, ay: 1 });
    },
    windows: [
      ins('steam', .08, .26, .68, .8, .44, 1.4, function (c, R, p, t) {      // cup steam
        crop(c, 'kitchen_bg', .64, .74, .26, R, '#141B26'); const u = U(); c.lineCap = 'round';
        for (let i = 0; i < 5; i++) { const ph = (t * .4 + i * .21) % 1, x0 = (-.22 + i * .11) * R.w; c.strokeStyle = 'rgba(232,238,244,' + (.55 * Math.sin(Math.PI * ph)) + ')'; c.lineWidth = (6 - ph * 3) * u; c.beginPath(); for (let k = 0; k <= 12; k++) { const q = k / 12, y = R.h * (.3 - q * .7 * (.5 + ph * .5)), x = x0 + Math.sin(q * 5 + t * 1.5 + i) * R.w * .05 * q; k ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
      }),
      ins('hand', .3, .5, .3, .8, .46, 1.5, function (c, R, p, t) { full(c, 'mother_hand', R, 1.03 + .05 * p); }),
      {      // EYE 1/3 — Merey: open -> half -> closed (she holds her tears back at the single cup)
        id: 'merey', push: .05, on: p => p > .64 && p < .92, ar: 1200 / 700,
        rect: p => ({ cx: .5, cy: .5, w: .8, ar: 1200 / 700, rot: -1.2 }),
        img: p => p < .72 ? 'eye_merey_open' : p < .8 ? 'eye_merey_half' : 'eye_merey_closed'
      }
    ],
    items: [
      { type: 'cap', text: 'Үшінші таң.', a: .05, b: .98, x: .5, y: .07, w: .5, par: 0 },
      { type: 'sfx', text: 'тық… тық…', a: .12, b: .3, x: .72, y: .5, w: .6, par: 0 },
      { type: 'hint', text: 'әйнекті сүртіп көр', a: .3, b: .62, once: true, exitFlag: 'wiped', x: .5, y: .545, w: .6, par: 0 },
      { type: 'thought', text: 'Анам бүгін дастарқанға бір-ақ кесе қойды.', lines: ['Анам бүгін', 'дастарқанға бір-ақ', 'кесе қойды.'], a: .26, b: .62, x: .3, y: .2, par: .12 },
      { type: 'thought', text: '…Маған емес.', a: .72, b: .98, x: .74, y: .66, w: .4, h: .17, par: .12 }
    ]
  });

  /* ---------- 3 · Қолшатырлар — «Ешкім бұрылмады» ---------- */
  const mereyPath = p => { const q = clamp((p - .04) / .92); return { x: .52 + .045 * Math.sin(q * 11) + .02 * Math.sin(q * 5), y: 1.1 - .62 * q, q }; };
  MS.scenes.push({
    id: 'umbrellas', len: 4.2, tr: 'yellow', keys: ['street_ground', 'street_umbrellas', 'merey_top'], grade: { bloom: .45 },
    draw(c, p, t, s, X) {
      const w = W(), h = H(), u = U(), q = (p - .5);
      L(c, 'street_ground', p, .55, { z: 1.25, dy: q * .55 * .3 * h });          // camera moves up the street: ground slides down
      MS.ripples(c, t, s, { id: 's3g', n: 12, asp: .5, rmax: 22, alpha: .5, y0: .05 });
      const mp = mereyPath(p); L(c, 'street_umbrellas', p, 1.0, { z: 1.32, dy: q * 1.0 * .3 * h });
      const sw = Math.sin(t * 3.2) * 1.2 * u, mx = mp.x * w + sw, my = mp.y * h;
      MS.glow(c, mx, my, w * .16, '242,194,48', .22, 'screen');
      MS.sprite(c, 'merey_top', { x: mx, y: my, w: w * .2, ax: .5, ay: .5, rot: Math.sin(mp.q * 11 + .4) * .12 });
      X.hood = { x: mx, y: my, r: w * .075 };
      // a stranger's umbrella tilts and pours its water over her; she does not even notice
      const uq = clamp((p - .3) / .3);
      if (uq > 0 && uq < 1) {
        const ux = lerp(w * 1.22, -w * .25, uq), uy = my - h * .035, tilt = -.55 * bump(uq, .25, .6) - .2;
        c.save(); c.translate(ux, uy); c.rotate(tilt);
        const g = c.createRadialGradient(-w * .03, -w * .03, w * .01, 0, 0, w * .22); g.addColorStop(0, '#26313f'); g.addColorStop(1, '#0c1119'); c.fillStyle = g; c.beginPath(); c.ellipse(0, 0, w * .21, w * .115, 0, 0, TAU); c.fill();
        c.strokeStyle = 'rgba(197,208,218,.5)'; c.lineWidth = 1.6 * u; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * w * .21, Math.sin(a) * w * .115); c.stroke(); }
        c.lineWidth = 2.4 * u; c.strokeStyle = 'rgba(214,226,238,.6)'; c.beginPath(); c.ellipse(0, 0, w * .21, w * .115, 0, 0, TAU); c.stroke(); c.restore();
        const pr = bump(uq, .3, .62), near = 1 - clamp(Math.abs(ux - mx) / (w * .22));
        if (pr * near > .05) {
          const rx = ux - w * .04, ry = uy + w * .1 * Math.cos(tilt) * .3 + w * .06;
          for (let i = 0; i < 22; i++) { const f = ((t * 1.4 + i / 22) % 1), x = lerp(rx, mx, f) + Math.sin(i * 3.7) * 4 * u, y = lerp(ry, my, f) - Math.sin(Math.PI * f) * h * .05; fall(c, x, y, (2 + (i % 3)) * u, .85 * pr * near * (f < .92 ? 1 : 0)); }
          for (let j = 0; j < 3; j++) { const k = ((t * 1.7 + j * .33) % 1); c.strokeStyle = 'rgba(226,238,250,' + (.7 * (1 - k) * pr * near) + ')'; c.lineWidth = 1.6 * u; c.beginPath(); c.ellipse(mx, my, (.02 + k * .08) * w, (.02 + k * .08) * w * .45, 0, 0, TAU); c.stroke(); }
        }
      }
      MS.rain(c, t, s, { id: 's3', layers: [0, 1], k: .7, ang: 5, lenk: .55, alpha: .85, speed: 1.3, scroll: .6 });
      MS.ripples(c, t, s, { id: 's3u', n: 18, asp: 1, rmax: 11, alpha: .45 });
    },
    windows: [
      ins('umb_edge', .12, .3, .3, .8, .44, 1.4, function (c, R, p, t) {      // dripping umbrella rim
        crop(c, 'street_umbrellas', .3, .35, .28, R, '#141B26'); const u = U();
        for (let i = 0; i < 7; i++) { const ph = (t * (.7 + i * .09) + i * .31) % 1, x = (-.42 + i * .14) * R.w, y = R.h * (-.05 + ph * .5); c.fillStyle = 'rgba(226,236,246,' + (.8 * (1 - ph)) + ')'; c.beginPath(); c.ellipse(x, y, 2.2 * u, 4.5 * u, 0, 0, TAU); c.fill(); }
        MS.glow(c, -R.w * .2, -R.h * .3, R.w * .5, '242,194,48', .22, 'screen');
      }),
      ins('stranger', .42, .58, .7, .76, .44, 1.4, function (c, R, p, t) {      // a stranger's shoulder
        crop(c, 'street_umbrellas', .72, .62, .3, R, '#141B26'); c.fillStyle = 'rgba(8,12,18,.45)'; c.fillRect(-R.w / 2, -R.h / 2, R.w, R.h); MS.glow(c, R.w * .25, -R.h * .3, R.w * .5, '197,208,218', .2, 'screen');
      }),
      ins('sleeve', .62, .8, .32, .8, .44, 1.4, function (c, R, p, t) {      // the yellow sleeve, soaked
        crop(c, 'merey_top', .78, .5, .5, R, '#1b232d'); MS.glow(c, 0, 0, R.w * .6, '242,194,48', .35, 'screen'); const u = U();
        for (let i = 0; i < 6; i++) { const ph = (t * .8 + i * .19) % 1, x = (-.35 + i * .14) * R.w, y = -R.h * .4 + ph * R.h * .8; c.fillStyle = 'rgba(232,240,250,' + (.7 * (1 - ph)) + ')'; c.beginPath(); c.ellipse(x, y, 2.4 * u, 4.6 * u, 0, 0, TAU); c.fill(); }
      })
    ],
    items: [
      { type: 'sfx', text: 'тарс… тұрс…', a: .06, b: .3, x: .3, y: .2, w: .6, par: 0 },
      { type: 'cap', text: 'Мыңдаған қолшатыр. Мыңдаған адам.', a: .06, b: .98, x: .5, y: .085, w: .8, par: 0 },
      { type: 'bub', text: 'Кешіріңіз!.. Кешіріңізші!', lines: ['Кешіріңіз!..', 'Кешіріңізші!'], a: .38, b: .98, x: .68, y: .5, par: .1, tail: 'bl' },
      { type: 'cap', text: 'Бірде-біреуі бұрылып қарамады.', a: .68, b: .98, x: .5, y: .9, w: .8, par: 0 }
    ]
  });

  /* ---------- 4 · Шалшық — «…ал мен жоқпын» ---------- */
  /* swing arc 0..1..0: rises (sine) to the peak at pk, then falls with an accelerating ease (decisive landing) */
  const arc = (q, pk) => q <= 0 || q >= 1 ? 0 : q < pk ? Math.sin(Math.PI / 2 * q / pk) : 1 - E.accelExit((q - pk) / (1 - pk));
  let legDark = null;
  const darkLeg = () => { const img = MS.img('boot_leg'); if (legDark && legDark.src === img) return legDark.c; const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height; const g = cv.getContext('2d'); g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(6,10,18,.5)'; g.fillRect(0, 0, cv.width, cv.height); legDark = { src: img, c: cv }; return cv; };
  const leg = (c, o) => { const img = o.dark ? darkLeg() : MS.img('boot_leg'), ww = o.w, hh = ww * img.height / img.width; c.save(); c.translate(o.x, o.y); c.rotate(o.rot); c.scale(1, o.sq); c.drawImage(img, -.5 * ww, -hh, ww, hh); c.restore(); };
  const stepRot = (q, r0) => q < .9 ? lerp(r0, .05, sm(q / .9)) : lerp(.05, 0, (q - .9) / .1);
  const squash = k => k > 0 && k < 1 ? 1 - .06 * Math.sin(Math.PI * k) : 1;
  const contact = j => .1 + .8 * (3.5 + 8 * j) / 16;
  MS.scenes.push({
    id: 'puddle', len: 3.6, tr: 'flip', keys: ['puddle_bg', 'boot_leg'], grade: { bloom: .45 },
    draw(c, p, t, s, X) {
      const w = W(), h = H(), u = U();
      const map = L(c, 'puddle_bg', p, .25, { z: 1.12 + .08 * eo(p) }), sy = map.y(.8), pz = { y0: map.y(.64) / h, y1: map.y(.94) / h, x0: map.x(.06) / w, x1: map.x(.94) / w };
      X.pz = { x0: map.x(.06), y0: map.y(.64), x1: map.x(.94), y1: map.y(.94) }; X.boot = { x: w * (p < .55 ? .46 : .6), y: sy };
      MS.rain(c, t, s, { id: 'p4', layers: [0, 1], ang: 8, lenk: 1.1, scroll: .3 });
      const c0 = contact(0), c1 = contact(1), im0 = { x: .46, y: (sy / h), k: (p - c0) / .17, size: .75 }, im1 = { x: .6, y: (sy / h), k: (p - c1) / .17, size: .75 };
      MS.ripples(c, t, s, Object.assign({ id: 'p4', n: 9, asp: .26, rmax: 60, impact: im0.k > 0 && im0.k < 1.4 ? im0 : null }, pz));
      MS.ripples(c, t, s, Object.assign({ id: 'p4b', n: 0, asp: .26, impact: im1.k > 0 && im1.k < 1.4 ? im1 : null }, pz));
      // leg A (front, lit): enters from the upper left, heel-first swing, lands at c0. leg B (back, dark, .9): rests at the left, then swings past A and lands at c1
      const lw = w * .36, qa = clamp((p - .03) / (c0 - .03)), qb = clamp((p - .47) / (c1 - .47));
      const A = { x: w * lerp(.18, .46, sm(qa)), y: sy - h * .55 * (1 - sm(clamp(qa / .55))) - h * .12 * arc(qa, .45), w: lw, rot: stepRot(qa, -.35), sq: squash((p - c0) / .05) };
      const B = { x: w * lerp(.28, .6, sm(qb)), y: sy - 6 * u - h * .14 * arc(qb, .4), w: lw * .9, rot: lerp(0, stepRot(qb, -.3), clamp(qb / .15)), sq: squash((p - c1) / .05), dark: true };
      const SZ = w * .19, k0 = (p - c0) / .12, k1 = (p - c1) / .12;
      MS.splash(c, w * .46, sy, k0, SZ, 0, 1); MS.splash(c, w * .6, sy - 6 * u, k1, SZ * .9, 0, 2);
      leg(c, B); leg(c, A);
      MS.splash(c, w * .46, sy, k0, SZ, 1, 1); MS.splash(c, w * .6, sy - 6 * u, k1, SZ * .9, 1, 2);
      MS.rain(c, t, s, { id: 'p4', layers: [2], ang: 8, lenk: 1.1, scroll: .3, splash: { y: sy / h, band: .1, n: 40 } });
    },
    windows: [Object.assign({
      id: 'puddle_close',
      content(c, R, p, t) {
        const u = U(); crop(c, 'puddle_bg', .5, .8, .5, R, '#141B26');
        MS.ripples(c, t, 0, { id: 'pc', box: { x: -R.w / 2, y: -R.h / 2, w: R.w, h: R.h }, n: 5, asp: .34, rmax: 90, y0: .3, y1: .95, alpha: 1.2 });
        MS.glow(c, 0, -R.h * .3, R.w * .5, '242,194,48', .16, 'screen');
      }
    }, reel({ n: 2, p0: .44, p1: .95, duty: .5, xs: [.3, .7], ys: [.8, .74], w: .46, ar: 1.35, rise: 1.65, rots: [-2, 2] }))],
    items: [
      { type: 'cap', text: 'Шалшыққа абайсызда бастым.', a: .05, b: .98, x: .5, y: .085, w: .8, par: 0 },
      { type: 'sfx', text: 'шалп!', a: .355, b: .54, x: .7, y: .24, w: .5, par: 0, cls: 'big' },
      { type: 'thought', text: 'Су бетінде шамдар да, аспан да бар…', lines: ['Су бетінде шамдар', 'да, аспан да бар…'], a: .44, b: .98, x: .3, y: .2, par: .1 },
      { type: 'thought', cls: 'shiver', text: '…ал мен жоқпын.', a: .76, b: .98, x: .7, y: .38, w: .46, h: .17, par: .1 }
    ]
  });

  /* ---------- 5 · Хабарландыру — «Әріп-әріптеп» ---------- */
  const posterIdx = p => { const g = 5 * sm((p - .1) / .74), a = Math.min(5, Math.floor(g)); return { a, b: Math.min(5, a + 1), f: a >= 5 ? 0 : g - a }; };
  MS.scenes.push({
    id: 'poster', len: 3.8, tr: 'drip', keys: ['poster_stop', 'poster_00', 'poster_01', 'poster_02', 'poster_03', 'poster_04', 'poster_05'], grade: { bloom: .5 },
    draw(c, p, t, s, X) {
      const w = W(), h = H(), u = U(), pi = posterIdx(p);
      const map = L(c, 'poster_stop', p, .25, { z: 1.12 });
      MS.glow(c, w * .5, map.y(.4), w * .7, '197,208,218', .1, 'screen');
      MS.rain(c, t, s, { id: 'p5', layers: [0, 1], ang: 10, scroll: .25, alpha: .8 });
      const ph = map.dh * .5, pw = ph * 720 / 1008, cx = map.x(.5), cy = map.y(.41);
      X.nameP = { x: cx + (.2 - .5) * pw, y: cy + (.78 - .5) * ph };       // the first letter of «МЕРЕЙ» on the poster
      c.save(); c.translate(cx, cy); c.rotate(-.016);
      c.shadowColor = 'rgba(5,8,12,.6)'; c.shadowBlur = 22 * u; c.shadowOffsetY = 8 * u;
      c.drawImage(MS.img('poster_0' + pi.a), -pw / 2, -ph / 2, pw, ph); c.shadowColor = 'transparent';
      if (pi.f > .01) { c.globalAlpha = sm(pi.f); c.drawImage(MS.img('poster_0' + pi.b), -pw / 2, -ph / 2, pw, ph); c.globalAlpha = 1; }
      c.fillStyle = 'rgba(238,241,242,.3)'; for (const sx of [-1, 1]) { c.save(); c.translate(sx * pw * .46, -ph * .49); c.rotate(sx * .6); c.fillRect(-18 * u, -7 * u, 36 * u, 14 * u); c.restore(); }
      c.restore();
      const gl = c.createLinearGradient(0, h * .1, w, h * .7); gl.addColorStop(0, 'rgba(238,241,242,0)'); gl.addColorStop(.5, 'rgba(238,241,242,.07)'); gl.addColorStop(1, 'rgba(238,241,242,0)'); c.fillStyle = gl; c.fillRect(0, 0, w, h);   // glass sheen
      MS.glassDrops(c, t, s, { id: 'p5', p, n: 16, refract: true, size: 1, box: { x: cx - pw / 2, y: cy - ph / 2, w: pw, h: ph } });
      MS.rain(c, t, s, { id: 'p5', layers: [2], ang: 10, scroll: .25 });
    },
    windows: [
      ins('tape', .1, .3, .3, .8, .42, 1.4, function (c, R, p, t) {      // tape corner
        crop(c, 'poster_00', .1, .05, .3, R, '#C5D0DA'); const u = U(); c.save(); c.rotate(-.5); c.fillStyle = 'rgba(214,220,214,.55)'; c.fillRect(-R.w * .3, -R.h * .12, R.w * .6, R.h * .24); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2 * u; c.strokeRect(-R.w * .3, -R.h * .12, R.w * .6, R.h * .24); c.restore();
      }),
      ins('ink', .4, .62, .7, .78, .42, 1.4, function (c, R, p, t) {      // ink running
        const i = Math.min(5, 2 + Math.floor(p * 3)); crop(c, 'poster_0' + i, .28, .78, .4, R, '#C5D0DA'); const u = U();
        for (let k = 0; k < 6; k++) { const ph = (t * .5 + k * .23) % 1, x = (-.4 + k * .16) * R.w; c.strokeStyle = 'rgba(30,50,85,' + (.5 * (1 - ph)) + ')'; c.lineWidth = 2.4 * u; c.beginPath(); c.moveTo(x, -R.h * .3); c.lineTo(x, -R.h * .3 + ph * R.h * .8); c.stroke(); }
      }),
      ins('letter_drop', .66, .86, .3, .8, .42, 1.4, function (c, R, p, t) {      // a drop on the letter «М»
        crop(c, 'poster_02', .16, .78, .3, R, '#C5D0DA'); MS.bead(c, -R.w * .22, 0, 20 * U(), 26 * U(), c.canvas, 0);
      })
    ],
    items: [
      { type: 'cap', text: 'Аялдамада менің суретім ілулі тұр.', a: .05, b: .98, x: .5, y: .085, w: .8, par: 0 },
      { type: 'thought', text: 'Мұны анам ілген. Үш күн бұрын.', lines: ['Мұны анам ілген.', 'Үш күн бұрын.'], a: .3, b: .98, x: .27, y: .78, par: .1 },
      { type: 'thought', text: 'Бүгін ол менің атымды есіне түсіре алмады.', lines: ['Бүгін ол менің', 'атымды есіне', 'түсіре алмады.'], a: .5, b: .98, x: .72, y: .2, par: .1 },
      { type: 'cap', text: 'Жаңбыр атымды әріп-әріптеп шайып жатыр.', a: .68, b: .98, x: .5, y: .93, w: .82, par: 0 }
    ]
  });

  /* ---------- 6 · Жаяу жүргінші жолы — «Мерей!» ---------- */
  const carQ = p => clamp((p - .3) / .3);
  MS.scenes.push({
    id: 'crossing', len: 4.0, tr: 'glare', keys: ['crossing_bg', 'crossing_car', 'merey_cross', 'hand_grab', 'eye_sanzhar'], grade: { bloom: .5 },
    draw(c, p, t, s, X) {
      const w = W(), h = H(), u = U(), q = carQ(p), fl = bump(p, .33, .43);
      const map = L(c, 'crossing_bg', p, .3, { z: 1.14 });
      const sg = MS.spot('crossing_bg', 'cy', (r, g, b) => (g > 150 && g > r + 50 && b > 110) ? g : 0, { x: .72, y: .27 });
      MS.glow(c, map.x(sg.x), map.y(sg.y), h * .12 * (1 + .12 * Math.sin(t * 3)), '95,211,192', .6, 'lighter');
      MS.glow(c, map.x(sg.x), map.y(sg.y) + h * .22, h * .3, '95,211,192', .12, 'screen');
      MS.rain(c, t, s, { id: 'c6', layers: [0, 1], ang: 10, scroll: .3 });
      if (q > 0 && q < 1) {
        const cwid = w * 1.3, xc = lerp(-.75 * w, 1.85 * w, Math.pow(q, 1.25)), yb = h * .82;
        const hl = MS.spot('crossing_car', 'hl', (r, g, b) => (r > 235 && g > 225 && b > 190) ? 255 : 0, { x: .9, y: .6 });
        MS.glow(c, xc + (hl.x - .5) * cwid + w * .25, yb - cwid * .66 * (1 - hl.y), w * .5, '255,236,170', .18 * q * 2, 'screen');
        for (let k = 3; k >= 1; k--) MS.sprite(c, 'crossing_car', { x: xc - k * 46 * u, y: yb, w: cwid, a: .13 });
        MS.sprite(c, 'crossing_car', { x: xc, y: yb, w: cwid, a: 1 });
        const fx = xc + (hl.x - .5) * cwid, fy = yb - cwid * .66 * (1 - hl.y);
        MS.glow(c, fx, fy, h * .26, '255,244,214', .85, 'lighter');
        c.save(); c.globalCompositeOperation = 'lighter'; const g2 = c.createLinearGradient(fx - w * .5, 0, fx + w * .3, 0); g2.addColorStop(0, 'rgba(255,244,214,0)'); g2.addColorStop(.85, 'rgba(255,244,214,.7)'); g2.addColorStop(1, 'rgba(255,244,214,0)'); c.fillStyle = g2; c.fillRect(fx - w * .5, fy - 2.5 * u, w * .8, 5 * u); c.restore();
      }
      // Merey steps off the kerb (back view), then is pulled back
      const step = clamp((p - .12) / .3), pull = E.whip(clamp((p - .6) / .08));
      MS.sprite(c, 'merey_cross', { x: w * (.42 + .035 * pull), y: h * (.9 + .02 * E.softInOut(step)) + Math.abs(Math.sin(step * 9)) * -3 * u * (1 - pull), h: h * .55 * (1 + .03 * step), ax: .5, ay: 1, rot: .06 * pull });
      if (fl > .01) { c.save(); c.globalCompositeOperation = 'screen'; c.fillStyle = 'rgba(238,244,250,' + (.55 * fl) + ')'; c.fillRect(0, 0, w, h); c.restore(); }
      // the second pair of headlights swells at the end (it hands the glare over to the next page)
      const g3 = sm((p - .8) / .2); X.glare = { x: w * .12, y: h * .66 };
      if (g3 > 0) { MS.glow(c, X.glare.x, X.glare.y, h * (.1 + .4 * g3), '255,244,214', .6 * g3, 'lighter'); MS.glow(c, X.glare.x, X.glare.y, h * .08 * (1 + g3), '255,255,255', .8 * g3, 'lighter'); }
      MS.rain(c, t, s, { id: 'c6', layers: [2], ang: 10, scroll: .3, splash: { y: .9, band: .05, n: 26 } });
    },
    windows: [
      Object.assign({
        id: 'signal',
        content(c, R, p, t) { const sg = MS.spot('crossing_bg', 'cy', (r, g, b) => (g > 150 && g > r + 50 && b > 110) ? g : 0, { x: .72, y: .27 }); crop(c, 'crossing_bg', sg.x, sg.y, .22, R, '#10161f'); MS.glow(c, 0, 0, R.w * .5, '95,211,192', .5 + .2 * Math.sin(t * 6), 'lighter'); }
      }, reel({ n: 1, p0: .06, p1: .26, duty: .7, xs: [.3], ys: [.8], w: .4, ar: 1.3, rise: 1.65, rots: [-2] })),
      Object.assign({
        id: 'flare',
        content(c, R, p, t) {
          const hl = MS.spot('crossing_car', 'hl', (r, g, b) => (r > 235 && g > 225 && b > 190) ? 255 : 0, { x: .9, y: .6 }); crop(c, 'crossing_car', hl.x, hl.y, .3, R, '#0a0f14');
          MS.glow(c, 0, 0, R.w * .8, '255,244,214', .9, 'lighter'); c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = 'rgba(255,255,255,.8)'; c.fillRect(-R.w / 2, -1.5 * U(), R.w, 3 * U()); c.fillRect(-1.5 * U(), -R.h / 2, 3 * U(), R.h); c.restore();
        }
      }, reel({ n: 1, p0: .3, p1: .5, duty: .6, xs: [.72], ys: [.76], w: .4, ar: 1.3, rise: 1.65, rots: [2] })),
      ins('grab', .66, .82, .32, .8, .5, 1.5, function (c, R, p, t) { full(c, 'hand_grab', R, 1.03 + .04 * p); }),      // the dry hand grips the wet mustard sleeve
      {      // EYE 2/3 — Sanzhar, deep blue, dry lashes
        id: 'sanzhar', push: .05, on: p => p > .84, ar: 1200 / 700,
        rect: p => ({ cx: .5, cy: lerp(.9, .5, eo((p - .84) / .1)), w: .9, ar: 1200 / 700, rot: lerp(2, -1, eo((p - .84) / .14)) }),
        img: () => 'eye_sanzhar'
      }
    ],
    items: [
      { type: 'cap', text: 'Жасыл жанды. Мен жолға шықтым.', a: .04, b: .6, x: .5, y: .085, w: .8, par: 0 },
      { type: 'sfx', text: 'БИИИП!', a: .34, b: .56, x: .5, y: .3, w: .8, par: 0, cls: 'big' },
      { type: 'cap', text: 'Жүргізуші мені көрмеді.', a: .44, b: .8, x: .5, y: .9, w: .7, par: 0 },
      { type: 'shock', text: 'Мерей!', a: .56, b: .9, x: .24, y: .2, w: .46, h: .26, par: .1 },
      { type: 'cap', text: 'Біреу білегімнен тартып қалды.', a: .68, b: .98, x: .5, y: .085, w: .8, par: 0 }
    ]
  });

  /* ---------- 7 · Иық артынан — «Жақсы белгі емес» ---------- */
  MS.scenes.push({
    id: 'ots', len: 3.8, tr: 'rise', keys: ['ots_bg', 'sanzhar_fig', 'ots_merey_fg', 'watch_0317'], grade: { bloom: .55 },
    draw(c, p, t, s, X) {
      const w = W(), h = H(), u = U();
      const map = L(c, 'ots_bg', p, .3, { z: 1.12 });
      const lamp = { x: map.x(.6), y: map.y(.08) }, fx = map.x(.58), fyb = map.y(.8), figH = map.dh * .5;
      X.lamp = lamp; X.fig = { x: fx, y: fyb - figH * .55 };
      c.save(); c.globalCompositeOperation = 'screen'; const cg = c.createLinearGradient(0, lamp.y, 0, fyb + 40 * u); cg.addColorStop(0, 'rgba(242,194,48,.2)'); cg.addColorStop(1, 'rgba(242,194,48,0)');
      c.fillStyle = cg; c.beginPath(); c.moveTo(lamp.x - 8 * u, lamp.y); c.lineTo(lamp.x + 8 * u, lamp.y); c.lineTo(lamp.x + w * .55, fyb + 40 * u); c.lineTo(lamp.x - w * .55, fyb + 40 * u); c.closePath(); c.fill(); c.restore();
      MS.glow(c, lamp.x, lamp.y, w * .3, '255,236,170', .8, 'lighter');
      MS.rain(c, t, s, { id: 'o7', layers: [0, 1], ang: 9, scroll: .3, cone: { x: lamp.x / w, y: lamp.y / h, spread: .42, len: .95 }, gap: { x: fx / w, y: (fyb - figH * .5) / h, rx: .15, ry: figH * .62 / h } });
      MS.glow(c, fx, fyb - figH * .5, figH * .55, '255,226,150', .08, 'screen');
      MS.sprite(c, 'sanzhar_fig', { x: fx + lerp(8, -8, p) * u, y: fyb, h: figH, ax: .5, ay: 1 });
      MS.rain(c, t, s, { id: 'o7', layers: [2], ang: 9, scroll: .3, cone: { x: lamp.x / w, y: lamp.y / h, spread: .42, len: .95 }, gap: { x: fx / w, y: (fyb - figH * .5) / h, rx: .15, ry: figH * .62 / h }, splash: { y: .84, band: .05, n: 30 } });
      L(c, 'ots_merey_fg', p, 1.5, { z: 1.2 + .06 * p, dy: -(p - .5) * .2 * h, dx: lerp(10, -14, p) * u, softA: .6, div: 12 });
    },
    windows: [ins('watch', .52, .72, .7, .8, .46, 450 / 320, function (c, R, p, t) { full(c, 'watch_0317', R, 1.03 + .04 * p); })],      // the watch, stopped at 03:17 — no explanation
    items: [
      { type: 'cap', text: 'Оның үстіне бірде-бір тамшы түспейді.', a: .06, b: .98, x: .5, y: .085, w: .8, par: 0 },
      { type: 'bub', text: 'Сен… мені көріп тұрсың ба?', lines: ['Сен… мені', 'көріп тұрсың ба?'], a: .28, b: .98, x: .3, y: .24, par: .1, tail: 'bl' },
      { type: 'bub', text: 'Көріп тұрмын.', a: .5, b: .98, x: .7, y: .27, w: .36, h: .17, par: .1, tail: 'br' },
      { type: 'bub', text: 'Және бұл — жақсы белгі емес.', lines: ['Және бұл —', 'жақсы белгі емес.'], a: .7, b: .98, x: .68, y: .43, par: .1, tail: 'br' }
    ]
  });

  /* ---------- 8 · Шатыр — «Кері жаңбыр» (hold to remember) ---------- */
  const upAuto = p => sm((p - .45) / .09);                      // scroll fallback: the rain turns once by itself
  const panel = (c, key, X, s, t, p0) => {      // large panel (not an eye window): slides in (softLand 12 f), leaves with accelExit
    const sc = X.sc, w = W(), h = H(), u = U(), age = MS.trig('turn8', sc.start + p0 * sc.len, s, t), xa = MS.trig('turn8x', sc.end - MS.TW / 2 + .04, s, t), xf = xa * 30;
    if (age < 0 || xf >= 13) return; const f = age * 30, pw = w * .84, ph = pw * 1350 / 1080;
    let y = h * .55 + (1 - E.softLand(f / 14)) * h * .14, a = clamp(f / 5), b = 0;
    if (xf > 0) { const e = E.accelExit(xf / 13); y -= .04 * h * e; b = 6 * u * e; a *= 1 - clamp((xf - 7) / 6); }
    c.save(); c.globalAlpha = a; if (b > .1)  MS.filt(c, 'blur(' + b + 'px)');
    c.shadowColor = 'rgba(5,8,12,.75)'; c.shadowBlur = 30 * u; c.shadowOffsetY = 10 * u; c.fillStyle = '#0b1118'; c.fillRect(w / 2 - pw / 2 - 5 * u, y - ph / 2 - 5 * u, pw + 10 * u, ph + 10 * u); c.shadowColor = 'transparent';
    c.save(); c.beginPath(); c.rect(w / 2 - pw / 2, y - ph / 2, pw, ph); c.clip(); MS.coverInto(c, MS.img(key), w / 2 - pw / 2, y - ph / 2, pw, ph, 1.02 + .05 * clamp(age / 3), 0, 0); c.restore();
    c.strokeStyle = 'rgba(197,208,218,.85)'; c.lineWidth = 2.2 * u; c.strokeRect(w / 2 - pw / 2, y - ph / 2, pw, ph); c.restore();  MS.filt(c, 'none');
  };
  MS.scenes.push({
    id: 'roof', len: 4.4, tr: 'eyes', keys: ['roof_sky', 'roof_deck', 'roof_pair', 'merey_turn'], grade: { bloom: .55 },
    draw(c, p, t, s, X) {
      const w = W(), h = H(), u = U(), hold = MS.upHold(), up = Math.max(hold, upAuto(p));
      L(c, 'roof_sky', p, .2, { z: 1.16 });
      MS.rain(c, t, s, { id: 'r8', layers: [0], k: .9, up, ang: 8, scroll: .15 });
      const map = L(c, 'roof_deck', p, 1.0, { z: lerp(1.1, 1.45, eo(p)), fy: .6, dy: (.5 - p) * .06 * h });
      const neon = MS.spot('roof_deck', 'neon', (r, g, b) => (Math.max(r, g, b) > 200 && Math.abs(r - g) + Math.abs(g - b) > 60) ? 255 : 0, { x: .72, y: .34 });
      MS.glow(c, map.x(neon.x), map.y(neon.y), h * .24, '95,211,192', .22 + .05 * Math.sin(t * 2.3), 'screen');
      MS.ripples(c, t, s, { id: 'r8', n: 9, asp: .3, rmax: 40, y0: map.y(.72) / h, y1: map.y(.95) / h, alpha: 1 - up });
      MS.sprite(c, 'roof_pair', { x: map.x(.5), y: map.y(.62), h: map.dh * .2, ax: .5, ay: 1 });
      MS.rain(c, t, s, { id: 'r8', layers: [1, 2], up, ang: 8, scroll: .5 });
      if (up > .05) MS.glow(c, w * .5, h * .45, w * .8, '197,208,218', .1 * Math.sin(Math.PI * clamp(up)), 'screen');
      // the glowing drop at the centre of the screen: «оны есіңе ал — басып тұр»
      const gd = sm((p - .14) / .06) * (1 - sm((p - .78) / .05)), pu = .5 + .5 * Math.sin(t * 3.1);
      if (gd > .01) {
        const gx = w * .5, gy = h * .5 - hold * h * .02, R = w * (.1 + .05 * pu + .1 * hold);
        MS.glow(c, gx, gy, R * 1.6, '255,236,170', .55 * gd, 'lighter'); MS.glow(c, gx, gy, R * .7, '255,250,230', .75 * gd, 'lighter');
        c.save(); c.globalAlpha = gd; MS.bead(c, gx, gy, 11 * u, 15 * u, null, 0); c.fillStyle = 'rgba(255,248,224,' + (.55 + .35 * hold) + ')'; c.beginPath(); c.ellipse(gx, gy, 6 * u, 9 * u, 0, 0, TAU); c.fill(); c.restore();
        if (hold > .02) for (let i = 0; i < 3; i++) { const k = (hold * 2 + t * .7 + i / 3) % 1; c.strokeStyle = 'rgba(255,240,200,' + (.5 * (1 - k) * hold) + ')'; c.lineWidth = 1.5 * u; c.beginPath(); c.arc(gx, gy, (14 + k * 70) * u, 0, TAU); c.stroke(); }
      }
      panel(c, 'merey_turn', X, s, t, .8);
    },
    items: [
      { type: 'cap', text: 'Ол мені шатырға алып шықты.', a: .04, b: .46, x: .5, y: .085, w: .8, par: 0 },
      { type: 'bub', text: 'Қара.', a: .2, b: .5, x: .7, y: .22, w: .26, h: .15, par: .1, tail: 'bl' },
      { type: 'hint', text: 'оны есіңе ал — басып тұр', a: .26, b: .76, once: true, exitFlag: 'held', x: .5, y: .66, w: .8, par: 0 },
      { type: 'cap', text: 'Тамшылар… аспанға қайтып барады.', a: .5, b: .78, x: .5, y: .9, w: .8, par: 0 },
      { type: 'bub', text: 'Біреу сені шын есіне алғанда, жаңбыр кері жауады.', lines: ['Біреу сені шын', 'есіне алғанда,', 'жаңбыр кері жауады.'], a: .58, b: .78, x: .3, y: .3, par: .1, tail: 'br' },
      { type: 'thought', text: 'Демек, мені әлі біреу ұмытпаған.', lines: ['Демек, мені әлі', 'біреу ұмытпаған.'], a: .7, b: .98, x: .5, y: .105, par: .06 },
      { type: 'thought', text: '…Кім?', a: .88, b: .98, x: .5, y: .915, w: .3, h: .13, par: .05 }
    ]
  });

  /* ---------- 9 · Екі көз — «Тек ұмытылғандар» ---------- */
  const pairG = p => 3 * sm((p - .28) / .45);
  MS.scenes.push({
    id: 'eyes', len: 3.6, tr: 'pupil', keys: ['pair_0', 'pair_1', 'pair_2', 'pair_3', 'watch_0317'], grade: { bloom: .55 },
    pupil: { x: .775, y: .48, r: .026 },
    draw(c, p, t, s, X) {
      const w = W(), h = H(), u = U(), r = MS.rng(909);
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0f151d'); g.addColorStop(.6, '#1b2430'); g.addColorStop(1, '#10161e'); c.fillStyle = g; c.fillRect(0, 0, w, h);
      const cols = ['242,194,48', '197,208,218', '110,137,163', '95,211,192', '201,150,42'];
      for (let i = 0; i < 22; i++) { const x = (r() + .02 * Math.sin(t * .3 + i)) * w, y = ((r() * .9 + .05) - p * .06 * (1 + r())) * h, rad = (22 + r() * 60) * u; MS.glow(c, x, y, rad, cols[Math.floor(r() * 5)], .13 + .06 * Math.sin(t * .8 + i), 'screen'); }
      MS.rain(c, t, s, { id: 'e9', layers: [0, 1, 2], k: .8, ang: 11, scroll: .3, alpha: .8 });
      MS.glow(c, w / 2, h * .47, w * .8, '110,137,163', .12 + .1 * sm((p - .5) / .3), 'screen');
    },
    after(c, p, t, s, X) {      // a tear leaves the left eye at the end
      const w = W(), h = H(), u = U(), q = clamp((p - .74) / .2); if (q <= 0) return;
      const ey = h * .47 + (w / (1600 / 560)) * .17, x = w * .27, y = ey + E.softInOut(q) * h * .22; c.save(); const gr = c.createLinearGradient(0, ey, 0, y); gr.addColorStop(0, 'rgba(214,228,242,0)'); gr.addColorStop(1, 'rgba(214,228,242,.5)'); c.strokeStyle = gr; c.lineWidth = 3 * u; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, ey); c.lineTo(x, y); c.stroke(); c.restore();
      MS.bead(c, x, y, 7 * u, 10 * u, c.canvas, 0);
    },
    windows: [
      {      // EYE 3/3 — both eyes, once in the whole episode
        id: 'pair', on: p => p > .05, push: .05, ar: 1600 / 560,
        content(c, R, p, t) {
          const g = pairG(p), a = Math.min(3, Math.floor(g)), b = Math.min(3, a + 1), f = a >= 3 ? 0 : sm(g - a), push = 1.03 + .05 * clamp(p);
          MS.coverInto(c, MS.img('pair_' + a), -R.w / 2, -R.h / 2, R.w, R.h, push, 0, 0);
          if (f > .01) { c.globalAlpha = f; MS.coverInto(c, MS.img('pair_' + b), -R.w / 2, -R.h / 2, R.w, R.h, push, 0, 0); c.globalAlpha = 1; }
        },
        rect: p => ({ cx: .5, cy: .47, w: lerp(.82, 1.0, eo((p - .05) / .3)), ar: 1600 / 560, rot: 0 })
      },
      ins('watch', .52, .7, .3, .86, .46, 450 / 320, function (c, R, p, t) { full(c, 'watch_0317', R, 1.03 + .04 * p); })      // the watch again — now it makes sense
    ],
    items: [
      { type: 'bub', cls: 'voice', text: 'Бізді тек ұмытылғандар ғана көре алады.', lines: ['Бізді тек ұмытылғандар', 'ғана көре алады.'], a: .1, b: .98, x: .5, y: .13, par: .08, tail: 'none' },
      { type: 'bub', cls: 'voice', text: 'Бұл қала мені үш жыл бұрын ұмытқан.', lines: ['Бұл қала мені үш жыл', 'бұрын ұмытқан.'], a: .34, b: .98, x: .5, y: .28, par: .08, tail: 'none' },
      { type: 'thought', text: 'Ол мені көріп тұр. Демек…', lines: ['Ол мені көріп тұр.', 'Демек…'], a: .74, b: .98, x: .5, y: .78, par: .08 }
    ]
  });

  /* ---------- 10 · Финал — «Жеті күн» (the last drop) ---------- */
  MS.scenes.push({
    id: 'finale', len: 4.2, keys: ['finale_sky', 'finale_city', 'finale_roof'], grade: { bloom: .55 },
    draw(c, p, t, s, X) {
      const w = W(), h = H(), u = U(), sc = X.sc;
      L(c, 'finale_sky', p, .15, { z: 1.14 });
      MS.lightning(c, t, { x: .7, per: 5.2, off: 1.4, sky: .45 });
      MS.rain(c, t, s, { id: 'f10', layers: [0], ang: 12, scroll: .15 });
      L(c, 'finale_city', p, .5, { z: 1.22 });
      MS.mist(c, t, s, { y: .62, h: .3, par: .4, vx: 7, alpha: .35 });
      L(c, 'finale_roof', p, 1.0, { z: lerp(1.25, 1.38, eo(p)) });
      MS.rain(c, t, s, { id: 'f10', layers: [1, 2], ang: 12 + 1, scroll: .5, splash: { y: .93, band: .04, n: 24 } });
      const Lg = sm((p - .7) / .25); if (Lg > 0) MS.glow(c, w / 2, h * .42, lerp(.2, .9, Lg) * h, cold, .22 * Lg, 'lighter');
      // the last drop lands on the screen glass; tap (or auto at p .9) and it rises (whip) while «Жалғасы бар…» is written
      const ta = MS.trig('tap10', sc.start + .9 * sc.len, s, t, sc.start + .6 * sc.len), dq = clamp((p - .6) / .1);
      if (dq > 0) {
        const yL = h * .66, x = w * .5, ya = ta < 0 ? lerp(-.05 * h, yL, E.softInOut(dq)) : lerp(yL, -.12 * h, E.whip(clamp(ta / .85)));
        const trl = ta < 0 ? (1 - dq) * h * .1 : E.whip(clamp(ta / .85)) * h * .22, rr = 11 * u * (ta < 0 ? 1 : 1 - .3 * clamp(ta / .85));
        if (trl > 2) { const gr = c.createLinearGradient(0, ya, 0, ya + trl); gr.addColorStop(0, 'rgba(226,238,250,.55)'); gr.addColorStop(1, 'rgba(226,238,250,0)'); c.fillStyle = gr; c.fillRect(x - 1.6 * u, ya, 3.2 * u, trl); }
        MS.glow(c, x, ya, w * (.07 + .02 * Math.sin(t * 3)), '200,225,250', .5, 'lighter'); MS.bead(c, x, ya, rr * .8, rr * 1.2, c.canvas, 1);
      }
    },
    items: [
      { type: 'cap', text: 'Жаңбыр тоқтаған күні мен толық жоғаламын.', a: .06, b: .98, x: .5, y: .085, w: .8, par: 0 },
      { type: 'bub', text: 'Жеті күнің бар.', a: .26, b: .98, x: .68, y: .24, w: .4, h: .17, par: .1, tail: 'bl' },
      { type: 'cap', cls: 'quiet', text: 'Жеті күнде бүкіл қала мені қайта есіне алуы керек.', a: .46, b: .98, x: .5, y: .43, w: .84, par: 0 },
      { type: 'hint', text: 'тамшыны түрт', a: .72, b: .9, once: true, exitFlag: 'tapped', x: .5, y: .73, w: .5, par: 0 },
      { type: 'cap', cls: 'whisper', text: 'Сен мені ұмытпайсың ғой?', a: .76, b: .98, x: .5, y: .81, w: .7, par: 0, noexit: true },
      { type: 'end', text: 'Жалғасы бар…', trigId: 'tap10', delay: .15, x: .5, y: .91, w: .7, par: 0, noexit: true }
    ]
  });
})();
