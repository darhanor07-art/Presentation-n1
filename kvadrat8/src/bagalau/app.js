// Бағалау тақтасы: mountBagalau(root, { tex, standalone, onClose, storageKey }) -> { destroy() }
import { parabolaSVG, ICON } from './svg.js';
import { getStickers, LEVELS } from './stickers.js';
import { createSound } from './sound.js';
import { CSS } from './style.js';

const GROUPS = ['Батыр', 'Күшті', 'Сәнқой', 'Мерекелік'];
const LV = {
  pos: { lab: 'D > 0', c: '#2FBF71', cd: '#1E8F52', cap: 'Екі түбір де табылды! Бәрін түсіндім.', toast: 'Тамаша! Екі түбір!' },
  zero: { lab: 'D = 0', c: '#F5B83D', cd: '#B07A0A', cap: 'Бір түбір: түсіндім, бірақ сұрағым бар.', toast: 'Жақсы! Сұрағыңды қой!' },
  neg: { lab: 'D < 0', c: '#F0545C', cd: '#B83A42', cap: 'Түбір жоқ: әлі түсінбедім, көмек керек.', toast: 'Ештеңе етпейді — бірге түсінеміз!' },
};
const PLANETS = [
  { id: 'mercury', name: 'Меркурий', txt: 'Өте ұнады, бәрін түсіндім!', d: 100 },
  { id: 'venus', name: 'Венера', txt: 'Ұнады, түсінікті', d: 130 },
  { id: 'earth', name: 'Жер', txt: 'Жақсы, бірақ сұрағым бар', d: 140 },
  { id: 'mars', name: 'Марс', txt: 'Қиындау болды', d: 115 },
  { id: 'jupiter', name: 'Юпитер', txt: 'Көмек керек', d: 200 },
  { id: 'saturn', name: 'Сатурн', txt: 'Ұнамады, түсінбедім', d: 150, ring: true },
];
const rad = (a) => (a * Math.PI) / 180;
// орбита: (rx, ry, бұрыш) — планета эллипс бойында тұрақты орында
const LAYOUT = {
  land: { W: 1760, H: 800, sun: { x: 170, y: 400, d: 300 }, p: { mercury: [380, 170, -40], venus: [580, 260, 35], earth: [790, 320, -35], mars: [980, 330, 30], jupiter: [1200, 350, -25], saturn: [1400, 360, 22] } },
  port: { W: 900, H: 1300, sun: { x: 450, y: 105, d: 200 }, circ: true, p: { mercury: [230, 230, 55], venus: [370, 370, 125], earth: [570, 570, 58], mars: [720, 720, 118], jupiter: [900, 900, 70], saturn: [1030, 1030, 104] } },
};
const U = (n) => `calc(var(--u)*${n})`;
const $ = (el, s) => el.querySelector(s);

let cssDone = false;
function injectCss() {
  if (cssDone || document.getElementById('bg-app-css')) { cssDone = true; return; }
  const s = document.createElement('style'); s.id = 'bg-app-css'; s.textContent = CSS; document.head.appendChild(s); cssDone = true;
}

function loadData(key) {
  const d = { v: 1, taps: [], settings: { solar: true, sound: true, group: null } };
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const j = JSON.parse(raw);
      if (j && Array.isArray(j.taps)) d.taps = j.taps.filter((t) => t && LEVELS.includes(t.d) && t.g >= 0 && t.g < 4);
      if (j && j.settings) { d.settings.solar = j.settings.solar !== false; d.settings.sound = j.settings.sound !== false; if (Number.isInteger(j.settings.group) && j.settings.group >= 0 && j.settings.group < 4) d.settings.group = j.settings.group; }
    }
  } catch (e) { /* жадта қалады */ }
  return d;
}

const rot = (ts) => (((Math.imul(ts | 0, 2654435761) >>> 0) % 2400) / 100) - 12;   // -12..+12 градус

export function mountBagalau(root, opts = {}) {
  const { tex = {}, standalone = false, onClose = null, storageKey = 'kvadrat8.bagalau.v1' } = opts;
  injectCss();
  const ST = getStickers();
  const snd = createSound();
  const data = loadData(storageKey);
  snd.set(data.settings.sound);
  const timers = new Set();
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); return id; };
  const save = () => { try { localStorage.setItem(storageKey, JSON.stringify({ v: 1, taps: data.taps, settings: data.settings })); } catch (e) { /* жадта қалады */ } };

  let step = 1, pending = null, busy = false, portrait = false, alive = true, menuOpen = false, starsRaf = 0;

  /* ───── DOM ───── */
  const app = document.createElement('div');
  app.className = 'bg-app' + (onClose ? ' bg-hasclose' : '');
  app.tabIndex = -1;
  app.setAttribute('role', 'application');
  app.setAttribute('aria-label', 'Бағалау тақтасы');
  const planetHtml = (p) => `<div class="bg-pl" data-act="planet" data-planet="${p.id}"><div class="bg-plbody" style="width:${p.d}px;height:${p.d}px">`
    + (p.ring ? `<div class="bg-ringw"><div class="bg-ring" style="width:${p.d * 2.3}px;height:${p.d * 0.62}px;left:${-p.d * 1.15}px;top:${-p.d * 0.31}px"></div></div>` : '')
    + `<div class="bg-orb"><div class="bg-tex" style="--t:url(${tex[p.id] || ''})"></div><div class="bg-shade"></div></div>`
    + (p.ring ? `<div class="bg-ringw"><div class="bg-ring bg-front" style="width:${p.d * 2.3}px;height:${p.d * 0.62}px;left:${-p.d * 1.15}px;top:${-p.d * 0.31}px"></div></div>` : '')
    + `<div class="bg-plbadge" data-pbadge="${p.id}" style="left:${p.d * 0.78}px;top:-12px">0</div></div>`
    + `<div class="bg-cluster" data-cluster="${p.id}" style="top:${p.d / 2}px"></div>`
    + `<div class="bg-plabel"><b>${p.name}</b><span>${p.txt}</span></div></div>`;
  app.innerHTML = `
  <div class="bg-top">
    <div class="bg-brand"><div class="bg-logo">${ICON.parabola()}</div>
      <div class="bg-brandtxt"><h2 class="bg-title">Бағалау тақтасы</h2>
        <div class="bg-chips"><span class="bg-chip" data-act="chip" data-t="chip1" data-step="1">1 · Өзіңді бағала</span><span class="bg-chip" data-act="chip" data-t="chip2" data-step="2">2 · Сабақ ұнады ма?</span><span class="bg-chip" data-act="chip" data-t="chip3" data-step="3">Нәтиже</span></div></div></div>
    <div class="bg-groups" data-t="groups">${GROUPS.map((n, i) => `<button class="bg-gbtn" data-act="group" data-group="${i}" aria-label="${n}"><span class="bg-gav"><img alt="" draggable="false" src="${ST.av[i]}"><span class="bg-gck">${ICON.check}</span></span><span class="bg-gname">${n}</span></button>`).join('')}</div>
    <div class="bg-tools"><button class="bg-iconbtn" data-act="gear" data-t="gear" aria-label="Мәзір">${ICON.gear}</button></div>
  </div>
  <div class="bg-main">
    <section class="bg-view bg-s1" data-view="step1">
      <div class="bg-head"><h1 class="bg-h1">Сенің дискриминантың қандай?</h1><div class="bg-sub">Өз деңгейіңді бас</div></div>
      <div class="bg-cards">${LEVELS.map((id) => `<div class="bg-card" data-act="level" data-level="${id}" role="button" style="--c:${LV[id].c};--cd:${LV[id].cd}">
        <div class="bg-band"><span class="bg-lab">${LV[id].lab}</span><span class="bg-badge" data-count-level="${id}">0</span></div>
        <div class="bg-plane" data-plane="${id}"></div>
        <div class="bg-cardbody"><div class="bg-cap">${LV[id].cap}</div><div class="bg-jar" data-jar="${id}"></div></div></div>`).join('')}</div>
    </section>
    <section class="bg-view bg-s2" data-view="step2">
      <canvas class="bg-stars"></canvas>
      <div class="bg-s2head"><h1 class="bg-h1">Сабақ ұнады ма?</h1><div class="bg-sub">Планетаңды бас</div></div>
      <div class="bg-solar"><div class="bg-stage" data-stage></div></div>
      <button class="bg-skip" data-act="skip" data-t="skip"><span>Өткізіп жіберу</span>${ICON.skip}</button>
    </section>
    <section class="bg-view bg-s3" data-view="results"></section>
  </div>
  <div class="bg-fx" data-fx></div>
  <div class="bg-toast" data-toast></div>
  ${onClose ? `<button class="bg-close" data-act="close" data-t="close" aria-label="Жабу">${ICON.close}</button>` : ''}
  <div class="bg-menu" data-menu hidden></div>
  <div class="bg-modal" data-modal hidden><div class="bg-mbox"><div class="bg-mq">Барлық нәтиже өшіріледі.<small>Тазалайсыз ба?</small></div><div class="bg-mbtns"><button class="bg-mb bg-yes" data-act="yes" data-t="yes">Иә, тазалау</button><button class="bg-mb bg-no" data-act="no" data-t="no">Жоқ</button></div></div></div>`;
  root.appendChild(app);
  const fx = $(app, '[data-fx]'), toastEl = $(app, '[data-toast]'), menu = $(app, '[data-menu]'), modal = $(app, '[data-modal]'), stage = $(app, '[data-stage]');
  const solar = $(app, '.bg-solar'), stars = $(app, '.bg-stars'), groupsEl = $(app, '[data-t=groups]');
  const views = { 1: $(app, '[data-view=step1]'), 2: $(app, '[data-view=step2]'), 3: $(app, '[data-view=results]') };

  /* ───── күн жүйесі сахнасы ───── */
  function buildStage() {
    const L = portrait ? LAYOUT.port : LAYOUT.land;
    stage.style.width = L.W + 'px'; stage.style.height = L.H + 'px';
    let orb = '';
    const pos = {};
    for (const p of PLANETS) {
      const [rx, ry, th] = L.p[p.id];
      pos[p.id] = [L.sun.x + rx * Math.cos(rad(th)), L.sun.y + ry * Math.sin(rad(th))];
      orb += `<ellipse cx="${L.sun.x}" cy="${L.sun.y}" rx="${rx}" ry="${ry}" fill="none" stroke="rgba(255,255,255,.26)" stroke-width="3" stroke-dasharray="4 14" stroke-linecap="round"/>`;
    }
    const sd = L.sun.d;
    stage.innerHTML = `<svg class="bg-orbits" width="${L.W}" height="${L.H}" viewBox="0 0 ${L.W} ${L.H}">${orb}</svg>`
      + `<div class="bg-sunwrap bg-sun" style="left:${L.sun.x - sd / 2}px;top:${L.sun.y - sd / 2}px;width:${sd}px;height:${sd}px"><div class="bg-sunglow" style="left:${-sd * 0.6}px;top:${-sd * 0.6}px;width:${sd * 2.2}px;height:${sd * 2.2}px"></div><div class="bg-plbody" style="width:${sd}px;height:${sd}px"><div class="bg-orb" style="box-shadow:0 0 60px rgba(255,170,40,.6)"><div class="bg-tex" style="--t:url(${tex.sun || ''})"></div><div class="bg-shade"></div></div></div></div>`
      + PLANETS.map(planetHtml).join('');
    for (const p of PLANETS) {
      const el = $(stage, `[data-planet=${p.id}]`), w = 330;
      el.style.width = w + 'px'; el.style.left = pos[p.id][0] - w / 2 + 'px'; el.style.top = pos[p.id][1] - p.d / 2 - 12 + 'px';
      el.style.paddingTop = '12px';
      const pb = $(el, '.bg-plbody'); pb.style.marginTop = '0';
      const cl = $(el, '[data-cluster]'); cl.style.top = 12 + p.d / 2 + 'px';
      el.dataset.d = p.d;
    }
    renderPlanets();
  }
  function fitStage() {
    const L = portrait ? LAYOUT.port : LAYOUT.land;
    const sw = solar.clientWidth, sh = solar.clientHeight; if (!sw || !sh) return;
    const s = Math.min(sw / L.W, sh / L.H);
    stage.style.transform = `translate(-50%,-50%) scale(${s})`;
  }

  /* ───── статистика ───── */
  const stats = () => {
    const lv = { pos: 0, zero: 0, neg: 0 }, pl = {}, gl = [0, 1, 2, 3].map(() => ({ pos: 0, zero: 0, neg: 0 }));
    PLANETS.forEach((p) => { pl[p.id] = 0; });
    for (const t of data.taps) { lv[t.d]++; gl[t.g][t.d]++; if (t.p && pl[t.p] != null) pl[t.p]++; }
    return { lv, pl, gl, total: data.taps.length };
  };

  /* ───── стикер банкілері ───── */
  // стикер биіктігі: банка өлшеміне қарай, n стикер сыятындай ең үлкені (px)
  const fitH = (n, W, H, capH) => {
    const ar = ST.ar;
    for (let h = capH; h > 14; h -= 2) {
      if (Math.floor(W / (h * ar * 0.74)) * Math.max(1, Math.floor(H / (h * 0.86))) >= n) return h;
    }
    return 14;
  };
  const jarH = (n, jar) => {
    const u = FXU(), W = jar.clientWidth - 34 * u, H = jar.clientHeight - 22 * u;
    if (W < 40 || H < 40) return 90 * u;
    return fitH(n, W, H, Math.min(H * 0.92, 215 * u));
  };
  const stImg = (t, h, extra = '') => `<img class="bg-st" alt="" draggable="false" src="${ST.st[t.g][t.d].url}" style="--h:${h};--r:${rot(t.ts)}deg;${extra}">`;
  function renderJar(id, hideLast) {
    const jar = $(app, `[data-jar=${id}]`), list = data.taps.filter((t) => t.d === id);
    const h = jarH(list.length, jar);
    jar.innerHTML = list.map((t, i) => stImg(t, h + 'px', hideLast && i === list.length - 1 ? 'visibility:hidden' : '')).join('');
    $(app, `[data-count-level=${id}]`).textContent = list.length;
    return jar.lastElementChild;
  }
  // планета сақиналары: жоғарыдан екі жаққа алма-кезек; төменгі сектор (атау) бос қалады
  function clusterSlots(n, r0) {
    const MAXA = (112 * Math.PI) / 180;
    for (const sz of [64, 52, 44, 38, 32, 28, 24]) {
      const out = [];
      for (let ring = 0; ring < 3 && out.length < n; ring++) {
        const R = r0 + 24 + ring * sz * 0.8, da = (sz * 0.88) / R, kmax = Math.floor(MAXA / da);
        for (let j = 0; j <= 2 * kmax && out.length < n; j++) {
          const k = Math.ceil(j / 2) * (j % 2 ? 1 : -1), a = -Math.PI / 2 + k * da;
          out.push([R * Math.cos(a), R * Math.sin(a)]);
        }
      }
      if (out.length >= n || sz === 24) return { sz, out };
    }
  }
  function renderCluster(pid, hideLast) {
    const p = PLANETS.find((x) => x.id === pid), cl = $(app, `[data-cluster=${pid}]`);
    const list = data.taps.filter((t) => t.p === pid), { sz, out } = clusterSlots(list.length, p.d / 2);
    cl.innerHTML = list.map((t, i) => {
      const [x, y] = out[Math.min(i, out.length - 1)], w = sz * ST.ar;
      return stImg(t, sz + 'px', `--x:${(x - w / 2).toFixed(1)}px;--y:${(y - sz / 2).toFixed(1)}px;` + (hideLast && i === list.length - 1 ? 'visibility:hidden' : ''));
    }).join('');
    const b = $(app, `[data-pbadge=${pid}]`); b.textContent = list.length; b.classList.toggle('bg-has', list.length > 0);
    return cl.lastElementChild;
  }
  function renderPlanets() { PLANETS.forEach((p) => renderCluster(p.id)); }
  function renderJars() { LEVELS.forEach((id) => renderJar(id)); }

  /* ───── нәтиже ───── */
  function renderResults() {
    const S = stats(), T = S.total, pct = (n) => (T ? Math.round((n / T) * 100) : 0);
    let vt = 'Әзірге бағалау жоқ', vc = '#6B4BD8', vd = '#4B33A8';
    if (T) {
      if (S.lv.pos / T >= 0.5) { vt = 'Сыныптың дискриминанты оң: D > 0! Тамаша!'; vc = '#2FBF71'; vd = '#1E8F52'; }
      else if (S.lv.neg / T >= 0.4) { vt = 'D < 0: бұл тақырыпты бірге тағы қайталаймыз!'; vc = '#F0545C'; vd = '#B83A42'; }
      else { vt = 'D = 0: жақсы, бірақ сұрақтар бар — талқылаймыз!'; vc = '#E9A21A'; vd = '#A8700A'; }
    }
    const rows = LEVELS.map((id) => {
      const list = data.taps.filter((t) => t.d === id), n = list.length;
      const w = n ? Math.max(9, (n / Math.max(1, Math.max(S.lv.pos, S.lv.zero, S.lv.neg))) * 100) : 0;
      return `<div class="bg-brow" style="--c:${LV[id].c};--cd:${LV[id].cd}"><div class="bg-bchip">${LV[id].lab}</div><div class="bg-btrack"><div class="bg-bfill" style="width:${w}%"></div><div class="bg-bst" data-bst="${id}">${list.map((t) => stImg(t, U(62))).join('')}</div></div><div class="bg-bnum" data-res="${id}">${n}<small>${pct(n)}%</small></div></div>`;
    }).join('');
    const gt = `<div class="bg-gt"><div></div>${LEVELS.map((id) => `<div class="bg-gth" style="--c:${LV[id].c}">${LV[id].lab}</div>`).join('')}`
      + GROUPS.map((n, g) => `<div class="bg-gtn"><img alt="" src="${ST.av[g]}"><span>${n}</span></div>` + LEVELS.map((id) => `<div class="bg-gtc${S.gl[g][id] ? '' : ' bg-z'}" data-res-g="${g}-${id}">${S.gl[g][id]}</div>`).join('')).join('') + '</div>';
    const maxP = Math.max(1, ...Object.values(S.pl));
    const pr = PLANETS.map((p) => `<div class="bg-prow"><div class="bg-pmini" style="--t:url(${tex[p.id] || ''})"></div><div class="bg-pn"><b>${p.name}</b><span>${p.txt}</span></div><div class="bg-ptrack"><div class="bg-pfill" style="width:${(S.pl[p.id] / maxP) * 100}%"></div></div><div class="bg-pc" data-res-p="${p.id}">${S.pl[p.id]}</div></div>`).join('');
    views[3].innerHTML = `<div class="bg-verdict" style="--vc:${vc};--vd:${vd}"><div class="bg-vtxt" data-t="verdict">${vt}<span class="bg-vtot">Барлығы: <span data-res-total>${T}</span> баға</span></div><button class="bg-print" data-act="print" data-t="print">${ICON.print}<span>Басып шығару</span></button></div>`
      + `<div class="bg-panels"><div class="bg-panel"><h3 class="bg-ph">Өзін бағалау</h3>${rows}<h3 class="bg-ph">Топтар бойынша</h3>${gt}</div><div class="bg-panel"><h3 class="bg-ph">Сабақ ұнады ма? Күн жүйесі</h3>${pr}</div></div>`;
    fitBars();
  }

  function fitBars() {
    const u = FXU();
    LEVELS.forEach((id) => {
      const box = $(app, `[data-bst=${id}]`); if (!box) return;
      const n = box.children.length, W = box.clientWidth - 16 * u, H = box.clientHeight - 6 * u;
      if (!n || W < 20) return;
      const h = fitH(n, W, H, Math.min(H * 0.95, 62 * u));
      box.querySelectorAll('.bg-st').forEach((im) => im.style.setProperty('--h', h + 'px'));
    });
  }

  /* ───── көріністер ───── */
  function renderChips() {
    app.querySelectorAll('.bg-chip').forEach((c) => {
      const s = +c.dataset.step;
      c.classList.toggle('bg-on', s === step);
      c.classList.toggle('bg-off', s === 2 && !data.settings.solar);
    });
  }
  function renderGroups() { app.querySelectorAll('.bg-gbtn').forEach((b) => b.classList.toggle('bg-on', +b.dataset.group === data.settings.group)); }
  function drawPlanes() {
    LEVELS.forEach((id) => { $(app, `[data-plane=${id}]`).innerHTML = parabolaSVG(id, { w: 360, h: 190, color: LV[id].c, animate: true }); });
  }
  function setStep(n) {
    step = n;
    for (const k of [1, 2, 3]) views[k].classList.toggle('bg-on', k === n);
    renderChips();
    if (n === 1) { drawPlanes(); renderJars(); }
    if (n === 2) { toastEl.classList.remove('bg-show'); fitStage(); drawStars(); startStars(); } else stopStars();
    if (n === 3) renderResults();
  }

  /* ───── жұлдыздар ───── */
  let starList = [], sCtx = null, sw = 0, sh = 0, lastStar = 0;
  function drawStars() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), w = stars.clientWidth, h = stars.clientHeight;
    if (!w || !h) return;
    if (stars.width !== Math.round(w * dpr) || stars.height !== Math.round(h * dpr)) { stars.width = Math.round(w * dpr); stars.height = Math.round(h * dpr); starList = []; }
    sCtx = stars.getContext('2d'); sw = w; sh = h;
    if (!starList.length) { let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); const n = Math.round(Math.min(180, (w * h) / 6000)); for (let i = 0; i < n; i++) starList.push({ x: r(), y: r(), r: 0.6 + r() * 1.9, p: r() * 6.28, sp: 0.8 + r() * 2.2 }); }
    sCtx.setTransform(dpr, 0, 0, dpr, 0, 0); sCtx.clearRect(0, 0, w, h);
    const t = performance.now() / 1000;
    for (const s of starList) { const a = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.sp + s.p)); sCtx.globalAlpha = a; sCtx.fillStyle = s.r > 1.9 ? '#FFE9A8' : '#fff'; sCtx.beginPath(); sCtx.arc(s.x * w, s.y * h, s.r, 0, 6.2832); sCtx.fill(); }
    sCtx.globalAlpha = 1;
  }
  function startStars() { if (starsRaf) return; const loop = (ts) => { starsRaf = requestAnimationFrame(loop); if (ts - lastStar > 60 && !document.hidden) { lastStar = ts; drawStars(); } }; starsRaf = requestAnimationFrame(loop); }
  function stopStars() { if (starsRaf) cancelAnimationFrame(starsRaf); starsRaf = 0; }

  /* ───── эффектілер ───── */
  const rootRect = () => { const r = app.getBoundingClientRect(); return { l: r.left, t: r.top, k: r.width / (app.offsetWidth || 1) || 1 }; };
  function toast(msg, kind) {
    toastEl.textContent = msg; toastEl.className = 'bg-toast' + (kind ? ' bg-' + kind : '');
    void toastEl.offsetWidth; toastEl.classList.add('bg-show');
    clearTimeout(toast.id); toast.id = later(() => toastEl.classList.remove('bg-show'), 2300);
  }
  function anim(el, kf, o) { try { return el.animate(kf, o); } catch (e) { return null; } }
  const FXU = () => parseFloat(getComputedStyle(app).getPropertyValue('--u')) || 1;
  function confetti(x, y, n, colors) {
    const u = FXU();
    for (let i = 0; i < n; i++) {
      const d = document.createElement('i'); const w = (8 + Math.random() * 9) * u, h = w * (1 + Math.random());
      d.style.cssText = `width:${w}px;height:${h}px;background:${colors[i % colors.length]};border-radius:${Math.random() < 0.4 ? '50%' : '3px'}`;
      fx.appendChild(d);
      const dx = (Math.random() - 0.5) * 700 * u, up = (180 + Math.random() * 360) * u, fall = (160 + Math.random() * 260) * u, r = (Math.random() - 0.5) * 900;
      const a = anim(d, [{ transform: `translate(${x}px,${y}px) rotate(0)`, opacity: 1 }, { transform: `translate(${x + dx * 0.55}px,${y - up}px) rotate(${r * 0.5}deg)`, opacity: 1, offset: 0.4 }, { transform: `translate(${x + dx}px,${y - up + up + fall}px) rotate(${r}deg)`, opacity: 0 }], { duration: 1100 + Math.random() * 700, easing: 'cubic-bezier(.3,.6,.5,1)' });
      (a ? a.finished : Promise.resolve()).then(() => d.remove(), () => d.remove());
      if (!a) d.remove();
    }
  }
  function sparkles(x, y, n, color) {
    const u = FXU();
    for (let i = 0; i < n; i++) {
      const d = document.createElement('div'); const s = (26 + Math.random() * 26) * u;
      d.innerHTML = `<svg viewBox="-10 -10 20 20" width="${s}" height="${s}"><path d="M0-10Q1.5-1.5 10 0Q1.5 1.5 0 10Q-1.5 1.5-10 0Q-1.5-1.5 0-10Z" fill="${color}"/></svg>`;
      fx.appendChild(d);
      const a0 = Math.random() * 6.28, dist = (90 + Math.random() * 190) * u, ex = x + Math.cos(a0) * dist - s / 2, ey = y + Math.sin(a0) * dist - s / 2;
      const a = anim(d, [{ transform: `translate(${x - s / 2}px,${y - s / 2}px) scale(.1) rotate(0)`, opacity: 0 }, { transform: `translate(${(x + ex) / 2}px,${(y + ey) / 2}px) scale(1.15) rotate(60deg)`, opacity: 1, offset: 0.4 }, { transform: `translate(${ex}px,${ey}px) scale(.2) rotate(140deg)`, opacity: 0 }], { duration: 800 + Math.random() * 500, easing: 'ease-out' });
      (a ? a.finished : Promise.resolve()).then(() => d.remove(), () => d.remove());
      if (!a) d.remove();
    }
  }
  function burst(kind, x, y) {
    if (kind === 'pos') { confetti(x, y, 30, ['#2FBF71', '#F5B83D', '#6B4BD8', '#F0545C', '#4FC3F7', '#FF8FB8']); sparkles(x, y, 8, '#FFD76B'); }
    else if (kind === 'zero') sparkles(x, y, 9, '#F5B83D');
    else sparkles(x, y, 5, '#A98BF5');
  }
  function squash(el) { anim(el, [{ scale: '1' }, { scale: '.97' }, { scale: '1.02' }, { scale: '1' }], { duration: 440, easing: 'ease-out' }); }
  function popEl(el) { anim(el, [{ scale: '1' }, { scale: '1.5' }, { scale: '.9' }, { scale: '1' }], { duration: 460, easing: 'ease-out' }); }

  // стикер ұшады: (x,y) -> нысана; доға + гравитация, қонғанда секіреді
  function fly(x0, y0, src, ar, target, rotEnd, startH, done) {
    if (!target) { done && done(); return; }
    const R = rootRect(), tr = target.getBoundingClientRect();
    const tw = tr.width / R.k, th = tr.height / R.k, tx = (tr.left - R.l) / R.k + tw / 2, ty = (tr.top - R.t) / R.k + th / 2;
    const fx0 = (x0 - R.l) / R.k, fy0 = (y0 - R.t) / R.k;
    const el = document.createElement('img'); el.src = src; el.draggable = false; el.style.cssText = `width:${tw}px;height:${th}px;transform-origin:50% 50%`;
    fx.appendChild(el);
    const s0 = startH / Math.max(th, 1), arc = Math.max(160, Math.abs(ty - fy0) * 0.55 + 150), kf = [];
    for (let i = 0; i <= 20; i++) {
      const t = i / 20, e = 1 - Math.pow(1 - t, 2.2);
      const cx = fx0 + (tx - fx0) * t, cy = fy0 + (ty - fy0) * t - arc * 4 * t * (1 - t);
      const s = s0 + (1 - s0) * e, r = -35 + (rotEnd + 35) * t;
      kf.push({ transform: `translate(${cx - tw / 2}px,${cy - th / 2}px) scale(${s}) rotate(${r}deg)`, opacity: t < 0.08 ? t / 0.08 : 1 });
    }
    const fin = () => { el.remove(); target.style.visibility = ''; anim(target, [{ scale: '1.2 .82' }, { scale: '.94 1.07' }, { scale: '1.03 .98' }, { scale: '1' }], { duration: 480, easing: 'ease-out' }); done && done(); };
    const a = anim(el, kf, { duration: 850, easing: 'linear' });
    if (a) { a.finished.then(fin, fin); } else fin();
  }

  /* ───── логика ───── */
  const lastLevelTap = { x: 0, y: 0 };
  function onLevel(id, e, card) {
    if (busy) return;
    if (data.settings.group == null) {
      groupsEl.classList.remove('bg-pulse'); void groupsEl.offsetWidth; groupsEl.classList.add('bg-pulse');
      later(() => groupsEl.classList.remove('bg-pulse'), 1900);
      snd.warn(); toast('Алдымен тобыңды таңда!', 'warn'); return;
    }
    busy = true; later(() => { busy = false; }, 700);
    const g = data.settings.group, tap = { ts: Date.now(), g, d: id, p: null };
    const r = card.getBoundingClientRect(), x = e.clientX || r.left + r.width / 2, y = e.clientY || r.top + r.height / 2;
    data.taps.push(tap); save(); renderChips();
    const target = renderJar(id, true);
    squash(card);
    fly(x, y, ST.st[g][id].url, ST.ar, target, rot(tap.ts), 120 * FXU(), () => popEl($(app, `[data-count-level=${id}]`)));
    snd.pop(); if (id === 'pos') snd.chime(); else if (id === 'zero') snd.soft();
    const R = rootRect(); burst(id, (x - R.l) / R.k, (y - R.t) / R.k);
    toast(LV[id].toast, id);
    if (data.settings.solar) { pending = tap; later(() => { if (pending === tap && alive) setStep(2); }, 600); }
  }
  function onPlanet(pid, e, el) {
    if (!pending) { toast('Алдымен 1-қадамда деңгейіңді бас!', 'warn'); later(() => setStep(1), 500); return; }
    const tap = pending; pending = null; tap.p = pid; save();
    const r = el.getBoundingClientRect(), x = e.clientX || r.left + r.width / 2, y = e.clientY || r.top + r.height / 2;
    const target = renderCluster(pid, true);
    el.classList.remove('bg-pop'); void el.offsetWidth; el.classList.add('bg-pop');
    fly(x, y, ST.st[tap.g][tap.d].url, ST.ar, target, rot(tap.ts), 130 * FXU(), () => popEl($(app, `[data-pbadge=${pid}]`)));
    snd.pop(); snd.blip();
    const R = rootRect(); sparkles((x - R.l) / R.k, (y - R.t) / R.k, 8, '#FFD76B');
    later(() => { if (alive && step === 2) { setStep(1); toast('Келесі оқушы!', 'pos'); snd.blip(); } }, 1600);
  }
  function undo() {
    const t = data.taps.pop(); if (!t) { toast('Болдырмайтын ештеңе жоқ', 'warn'); return; }
    if (pending === t) pending = null;
    save(); renderJars(); renderPlanets(); if (step === 3) renderResults();
    if (step === 2) setStep(1);
    toast('Соңғы баға өшірілді', ''); snd.blip();
  }
  function resetAll() { data.taps.length = 0; pending = null; save(); renderJars(); renderPlanets(); if (step === 3) renderResults(); if (step === 2) setStep(1); toast('Тазаланды', ''); }
  function fullscreen() {
    try {
      const d = document;
      if (d.fullscreenElement) d.exitFullscreen(); else (d.documentElement.requestFullscreen || d.documentElement.webkitRequestFullscreen).call(d.documentElement);
    } catch (e) { /* рұқсат жоқ */ }
  }
  function closeMenu() { menuOpen = false; menu.hidden = true; }
  function renderMenu() {
    const sw = (on) => `<span class="bg-sw${on ? ' bg-on' : ''}"></span>`;
    menu.innerHTML = `<button class="bg-mi" data-act="undo" data-t="undo">${ICON.undo}<span>Соңғысын болдырмау</span></button>
      <button class="bg-mi bg-danger" data-act="reset" data-t="reset">${ICON.trash}<span>Тазалау</span></button>
      <button class="bg-mi" data-act="solar" data-t="solar">${ICON.planet}<span>Күн жүйесі қадамы</span>${sw(data.settings.solar)}</button>
      <button class="bg-mi" data-act="sound" data-t="sound">${data.settings.sound ? ICON.sound : ICON.mute}<span>Дыбыс</span>${sw(data.settings.sound)}</button>
      <button class="bg-mi" data-act="full" data-t="full">${ICON.full}<span>Толық экран</span></button>
      <button class="bg-mi" data-act="results" data-t="results">${ICON.chart}<span>Нәтиже</span></button>`;
  }
  function openMenu() { renderMenu(); menu.hidden = false; menuOpen = true; }

  /* ───── оқиғалар ───── */
  const stop = (e) => e.stopPropagation();
  const onClick = (e) => {
    snd.unlock();
    const a = e.target.closest ? e.target.closest('[data-act]') : null;
    if (menuOpen && !(e.target.closest && e.target.closest('[data-menu]')) && !(a && a.dataset.act === 'gear')) closeMenu();
    if (a) {
      const act = a.dataset.act;
      if (act === 'level') onLevel(a.dataset.level, e, a);
      else if (act === 'planet') onPlanet(a.dataset.planet, e, a);
      else if (act === 'group') { data.settings.group = +a.dataset.group; save(); renderGroups(); snd.blip(); }
      else if (act === 'chip') { const s = +a.dataset.step; if (s !== step && (s !== 2 || data.settings.solar)) setStep(s); }
      else if (act === 'gear') { menuOpen ? closeMenu() : openMenu(); }
      else if (act === 'skip') { pending = null; setStep(1); }
      else if (act === 'close') onClose && onClose();
      else if (act === 'print') { try { window.print(); } catch (err) { /* */ } }
      else if (act === 'undo') { undo(); closeMenu(); }
      else if (act === 'reset') { closeMenu(); modal.hidden = false; }
      else if (act === 'yes') { modal.hidden = true; resetAll(); }
      else if (act === 'no') modal.hidden = true;
      else if (act === 'solar') { data.settings.solar = !data.settings.solar; save(); renderMenu(); renderChips(); if (!data.settings.solar) { pending = null; if (step === 2) setStep(1); } }
      else if (act === 'sound') { data.settings.sound = !data.settings.sound; snd.set(data.settings.sound); save(); renderMenu(); if (data.settings.sound) snd.pop(); }
      else if (act === 'full') { fullscreen(); closeMenu(); }
      else if (act === 'results') { closeMenu(); setStep(3); }
    }
    e.stopPropagation();
  };
  const onKey = (e) => {
    if (e.key === 'Escape') {
      if (!modal.hidden) modal.hidden = true; else if (menuOpen) closeMenu(); else if (onClose) onClose();
    }
    e.stopPropagation();
  };
  const noCtx = (e) => e.preventDefault();
  for (const n of ['pointerdown', 'pointerup', 'touchstart', 'mousedown', 'mouseup']) app.addEventListener(n, stop);
  app.addEventListener('click', onClick);
  app.addEventListener('keydown', onKey);
  app.addEventListener('contextmenu', noCtx);
  app.addEventListener('dragstart', noCtx);
  // ендірілген режим: пернелер деккке өтпеуі үшін терезенің capture-кезеңінде ұстаймыз
  const winKey = (e) => { if (!alive) return; if (e.target && app.contains(e.target)) return; onKey(e); };
  if (onClose) window.addEventListener('keydown', winKey, true);

  /* ───── өлшем ───── */
  function resize() {
    const w = app.clientWidth, h = app.clientHeight; if (!w || !h) return;
    portrait = w / h < 0.95;
    const u = portrait ? Math.max(0.5, Math.min(1, w / 1100)) : Math.max(0.58, Math.min(1.5, Math.min(w / 1920, h / 1080)));
    app.style.setProperty('--u', u.toFixed(4) + 'px');
    const was = app.classList.contains('bg-portrait');
    app.classList.toggle('bg-portrait', portrait);
    if (was !== portrait || !stage.firstChild) buildStage();
    fitStage(); if (step === 2) drawStars(); if (step === 1 && stage.firstChild) renderJars(); if (step === 3) fitBars();
  }
  let ro = null;
  if (typeof ResizeObserver !== 'undefined') { ro = new ResizeObserver(() => resize()); ro.observe(app); }
  else window.addEventListener('resize', resize);

  /* ───── старт ───── */
  resize(); renderGroups(); renderJars(); setStep(1);
  try { app.focus({ preventScroll: true }); } catch (e) { /* */ }

  return {
    destroy() {
      alive = false; stopStars(); timers.forEach(clearTimeout); timers.clear();
      if (ro) ro.disconnect(); else window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', winKey, true);
      app.remove();
    },
  };
}
