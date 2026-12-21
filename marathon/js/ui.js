// DOM көрінісі мен оқиғалар. Деректер мәтін ретінде келеді — HTML-ге escape арқылы немесе textContent арқылы ғана қойылады.
// Екі экран: #day (күнделікті енгізу: санаттар, сандар, ползунок) және #month (3D ағаш + бөлік белгілері).
import { NORMS, NORM_BY_ID, PARTS, PART_BY_ID, GLYPHS, CATEGORIES, JUZ30, YFK, MONTH_PRIZE, SMART_WATCH_PRIZE, KINDLE_PRIZE } from './data.js';
import * as L from './logic.js';
import * as D from './dates.js';
import { createDayStrip } from './charts.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Қазақша сан пішімі: «15 000» (мыңдықтар бос орынмен). Кейбір браузерлерде kk-KZ деректері жоқ,
// сонда Intl үнсіз ағылшынша «15,000» береді — сондықтан мыңдықтарды өзіміз бөлеміз.
const nf = {
  format(n) {
    const v = Math.round(Number(n) * 100) / 100;
    const [i, d] = String(Math.abs(v)).split('.');
    return (v < 0 ? '−' : '') + i.replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + (d ? ',' + d : '');
  },
};
const QUARTERS = { 0.25: '¼', 0.5: '½', 0.75: '¾' };

/** Норма үшін сан пішімі; жәушән ширектері «1¼», «½». */
export function fmtNum(norm, n) {
  if (norm && norm.step < 1) {
    const w = Math.floor(n + 1e-9);
    const f = Math.round((n - w) * 4) / 4;
    const q = QUARTERS[f] || '';
    if (!q) return String(w + (f >= 1 ? 1 : 0));
    return (w ? String(w) : '') + q;
  }
  return nf.format(n);
}

const glyph = (partId) => `<span class="glyph">${GLYPHS[partId]}</span>`;
const CHECK = '<svg class="chk" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const CHECK_S = '<svg class="jck" viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

const STATUS_TEXT = {
  saved: (t) => 'Бұлтта сақталды' + (t ? ' · ' + String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0') : ''),
  saving: () => 'Сақталуда…',
  offline: () => 'Желі жоқ — кейін сақталады',
  local: () => 'Жергілікті режим — деректер осы құрылғыда',
  connecting: () => 'Қосылуда…',
  quota: () => 'Бұлт квотасы толды',
  error: () => 'Сақтау қатесі',
};

/** Жұқа прогресс сақинасы (pathLength=1 арқылы). */
const ring = (size, r, sw) => `<svg class="ring" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true"><circle class="rt" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${sw}"/><circle class="rf" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${sw}" pathLength="1" stroke-dasharray="0 1"/></svg>`;
const setRing = (host, frac) => {
  const c = $('.rf', host);
  if (c) c.setAttribute('stroke-dasharray', `${Math.max(0, Math.min(1, frac)).toFixed(3)} 1`);
};

export function createUI({ store, hooks = {} }) {
  let sel = '';
  let cat = 'read';
  let monthIdx = 0;
  let screen = 0;
  let builtKey = '';
  let focusedPart = null;
  let dragging = null;
  let sheetOpen = false;
  const numState = new WeakMap();
  let toastTimer = 0;
  let expanded = {}; // норма -> кеңейтілген max (тек таңдалған күн үшін)
  let expandedDate = '';
  const expandAnim = new Set();
  const lastMax = {};
  let burst = null; // бір нормадағы қатар өзгерістер: қайтару бастапқы мәнге оралады

  const pager = $('#pager');
  const st = () => store.state;
  const months = () => L.getMonths(st().settings);
  const todayKey = () => D.todayKey();
  const range = () => L.marathonRange(months());

  // ---------- helpers ----------
  function showNum(el, v, fmtFn) {
    const prev = numState.get(el);
    if (prev && prev.raf) cancelAnimationFrame(prev.raf);
    numState.set(el, { v });
    el.textContent = fmtFn(v);
  }
  function setNum(el, to, fmtFn = (v) => nf.format(Math.round(v))) {
    const prev = numState.get(el);
    if (prev && prev.raf) cancelAnimationFrame(prev.raf);
    const from = prev ? prev.v : to;
    numState.set(el, { v: to });
    if (reduced() || from === to) { el.textContent = fmtFn(to); return; }
    const t0 = performance.now();
    const dur = 450;
    const rec = numState.get(el);
    const step = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      el.textContent = fmtFn(from + (to - from) * e);
      if (k < 1) rec.raf = requestAnimationFrame(step); else el.textContent = fmtFn(to);
    };
    rec.raf = requestAnimationFrame(step);
  }
  function setBar(bar, frac) {
    bar.style.transform = `scaleX(${Math.max(0, Math.min(1, frac)).toFixed(3)})`;
  }

  function hideToast() {
    clearTimeout(toastTimer);
    $('#toasts').innerHTML = '';
  }
  function showToast(text, undo) {
    const box = $('#toasts');
    box.innerHTML = '';
    clearTimeout(toastTimer);
    const el = document.createElement('div');
    el.className = 'toast';
    const span = document.createElement('span');
    span.textContent = text;
    el.append(span);
    if (undo) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'undo';
      b.textContent = 'Қайтару';
      b.addEventListener('click', () => { undo(); hideToast(); });
      el.append(b);
    }
    box.append(el);
    toastTimer = setTimeout(() => { if (el.parentNode) el.remove(); }, 4000);
  }

  // ---------- экрандар (pager) ----------
  const screenIndex = () => Math.max(0, Math.min(1, Math.round(pager.scrollLeft / (pager.clientWidth || 1))));
  function gotoScreen(i, instant) {
    pager.scrollTo({ left: i * pager.clientWidth, behavior: instant || reduced() ? 'auto' : 'smooth' });
    if (instant) updateScreen();
  }
  function updateScreen() {
    const i = screenIndex();
    $$('#dots button').forEach((b) => {
      if (Number(b.dataset.screen) === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    });
    if (i === screen) return;
    screen = i;
    document.documentElement.dataset.screen = String(i);
    if (i !== 1 && sheetOpen) closeSheet(true);
    hooks.onScreen && hooks.onScreen(i);
  }
  let scrollRaf = 0;
  pager.addEventListener('scroll', () => {
    if (scrollRaf) return;
    scrollRaf = requestAnimationFrame(() => { scrollRaf = 0; updateScreen(); });
  }, { passive: true });
  window.addEventListener('resize', () => gotoScreen(screen, true));
  $('#dots').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-screen]');
    if (b) gotoScreen(Number(b.dataset.screen));
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && sheetOpen) { closeSheet(); return; }
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const t = e.target;
    if (t && t.closest && t.closest('input, textarea, select, dialog, [contenteditable], [role="tab"]')) return;
    if (sheetOpen) return;
    gotoScreen(e.key === 'ArrowRight' ? 1 : 0);
  });

  // ---------- таңдау ----------
  function selectDate(key) {
    const r = range();
    sel = D.clampKey(D.isKey(key) ? key : todayKey(), r.start, r.end);
    renderDay();
  }
  const curVal = (id) => Number((st().days[sel] || {})[id]) || 0;

  // ---------- #day: құрылым ----------
  function buildCats() {
    $('#cats').innerHTML = CATEGORIES.map((c) =>
      `<button class="pill" type="button" role="tab" id="cat-${c.id}" data-cat="${c.id}" aria-selected="false" aria-controls="panel-${c.id}">${ring(20, 8, 2.4)}<span>${c.label}</span></button>`).join('');
  }

  function sliderRowHTML(id, label, unit) {
    const l = esc(label);
    return `<li class="srow" id="row-${id}" data-id="${id}">
      <div class="srow-head"><span class="srow-name">${l}</span>
        <span class="srow-val">${CHECK.replace('class="chk"', `class="chk" id="chk-${id}" hidden`)}<button type="button" class="num" id="num-${id}" data-id="${id}" aria-label="${l}: дәл санды енгізу">0</button><input class="num-in" id="in-${id}" data-id="${id}" type="text" inputmode="decimal" autocomplete="off" hidden aria-label="${l}, ${esc(unit)}"><span class="of" id="of-${id}"></span></span></div>
      <div class="slider" id="sld-${id}"><input class="range" id="sl-${id}" data-id="${id}" type="range" min="0" max="10" step="1" value="0" aria-label="${l}, ${esc(unit)}"><i class="tick" id="tick-${id}" aria-hidden="true"></i></div></li>`;
  }
  function tileHTML(n) {
    return `<button type="button" class="tile" id="sw-${n.id}" data-norm="${n.id}" role="switch" aria-checked="false" aria-label="${esc(n.label)}">${glyph(n.part)}<span>${esc(n.short)}</span><i class="must" aria-hidden="true"></i></button>`;
  }

  function buildPanels(month) {
    const html = CATEGORIES.map((c) => {
      let inner;
      if (c.id === 'memo') {
        inner = `<p class="juz-head" id="juz-head">30-пара</p>
          <div class="juz-grid" id="juz-grid">${JUZ30.map(([num, name]) => `<button type="button" class="jchip" id="jz-${num}" data-num="${num}" role="switch" aria-checked="false" aria-label="${num}, ${esc(name)}"><span>${esc(name)}</span>${CHECK_S}</button>`).join('')}</div>
          <div class="yfk-row">${YFK.map((y) => `<button type="button" class="ychip" id="yk-${y.id}" data-y="${y.id}" role="switch" aria-checked="false" aria-label="${esc(y.label)}, ${y.max} аят"><span>${esc(y.label)}</span>${CHECK_S}</button>`).join('')}</div>
          <div class="badges"><span class="badge" id="badge-watch">Smart Watch ${SMART_WATCH_PRIZE / 1000}K</span><span class="badge" id="badge-kindle">Kindle ${KINDLE_PRIZE / 1000}K</span></div>`;
      } else {
        const list = c.norms.map((id) => NORM_BY_ID[id]).filter((n) => L.target(n, month) != null);
        const sl = list.filter((n) => n.kind === 'count');
        const tg = list.filter((n) => n.kind !== 'count');
        inner = (sl.length ? `<ul class="srows">${sl.map((n) => sliderRowHTML(n.id, n.label, n.unit)).join('')}</ul>` : '')
          + (tg.length ? `<div class="tiles" data-n="${tg.length}">${tg.map(tileHTML).join('')}</div>` : '');
      }
      return `<div class="cat-panel" id="panel-${c.id}" data-cat="${c.id}" role="tabpanel" aria-labelledby="cat-${c.id}"${c.id === cat ? '' : ' hidden'}>${inner}</div>`;
    }).join('');
    $('#cat-body').innerHTML = html;
  }

  /** Норманың бүгінгі орындалу үлесі (null — есептелмейді). */
  function normScore(p) {
    if (!p) return null;
    if (p.kind === 'count') {
      if (p.status === 'month-done') return 1;
      return p.todayTarget > 0 ? Math.min(1, p.todayDone / p.todayTarget) : null;
    }
    if (p.kind === 'day') {
      if (p.status === 'today-done' || p.status === 'month-done') return 1;
      return p.status === 'must' ? 0 : null;
    }
    return p.status === 'optional' ? null : 1;
  }

  function setSliderUI(id, v, max, step, tgt) {
    const sl = $('#sl-' + id);
    if (!sl) return;
    const aligned = Math.abs(v / step - Math.round(v / step)) < 1e-9;
    const from = lastMax[id];
    lastMax[id] = max;
    if (expandAnim.has(id)) {
      expandAnim.delete(id);
      if (from != null && max > from && !reduced()) { animateMax(sl, id, from, max, v, step, tgt); return; }
    }
    sl.max = String(max);
    sl.step = String(aligned ? step : (NORM_BY_ID[id] ? NORM_BY_ID[id].step : 1));
    if (Number(sl.value) !== v) sl.value = String(v);
    sl.style.setProperty('--r', max > 0 ? Math.min(1, v / max).toFixed(4) : '0');
    const sld = $('#sld-' + id);
    const tick = $('#tick-' + id);
    if (tgt != null && tgt > 0 && tgt <= max) { sld.style.setProperty('--t', (tgt / max).toFixed(4)); tick.hidden = false; } else tick.hidden = true;
  }

  /** Максимум кеңейгенде тұтқа ортаға қарай тез ақырын жылжиды (max-ты кадр сайын өзгертеміз). */
  function animateMax(sl, id, from, to, v, step, tgt) {
    const t0 = performance.now();
    const dur = 320;
    const sld = $('#sld-' + id);
    sl.step = 'any';
    sl.value = String(v);
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - k, 3);
      const m = from + (to - from) * e;
      sl.max = String(m);
      sl.value = String(v);
      sl.style.setProperty('--r', Math.min(1, v / m).toFixed(4));
      if (tgt) sld.style.setProperty('--t', Math.min(1, tgt / m).toFixed(4));
      if (k < 1) requestAnimationFrame(tick);
      else { sl.max = String(to); sl.step = String(step); sl.value = String(v); lastMax[id] = to; }
    };
    $('#tick-' + id).hidden = !(tgt > 0);
    requestAnimationFrame(tick);
  }

  function renderDay() {
    const state = st();
    const ms = months();
    const today = todayKey();
    const r = range();
    if (!sel) sel = D.clampKey(today, r.start, r.end);
    const month = L.monthOf(sel, ms) || L.currentMonth(sel, ms);
    if (expandedDate !== sel) { expanded = {}; expandedDate = sel; }

    const input = $('#date-input');
    input.min = r.start; input.max = r.end;
    if (input.value !== sel) input.value = sel;
    $('#date-label').textContent = D.kkDay(sel);
    $('#date-prev').disabled = sel <= r.start;
    $('#date-next').disabled = sel >= r.end;
    const dn = Math.min(D.daysInclusive(month.start, sel), D.daysInclusive(month.start, month.windowEnd));
    $('#day-sub').textContent = `${month.label} · ${dn}-күн${sel === today ? ' · бүгін' : ''}`;
    setBar($('#day-bar'), L.dayScore(sel, state) || 0);

    if (!$('#cats').firstChild) buildCats();
    const key = month.id;
    if (builtKey !== key) { buildPanels(month); builtKey = key; }

    // санат қойындылары
    const fr = {};
    for (const c of CATEGORIES) {
      const b = $('#cat-' + c.id);
      const on = c.id === cat;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
      b.classList.toggle('on', on);
      $('#panel-' + c.id).hidden = !on;
      fr[c.id] = [];
    }

    for (const n of NORMS) {
      const p = L.dayPlan(n, month, sel, state.days);
      if (!p) continue;
      const c = CATEGORIES.find((x) => x.norms.includes(n.id));
      const sc = normScore(p);
      if (sc != null) fr[c.id].push(sc);
      if (p.kind === 'count') {
        if (dragging === n.id) continue;
        const row = $('#row-' + n.id);
        const max = Math.max(L.sliderMax(n, p), expanded[n.id] || 0);
        row.dataset.status = p.status;
        row.dataset.target = String(p.todayTarget);
        const numEl = $('#num-' + n.id);
        if ($('#in-' + n.id).hidden) setNum(numEl, p.todayDone, (v) => fmtNum(n, v));
        $('#of-' + n.id).textContent = p.status === 'month-done' ? n.unit : `/ ${fmtNum(n, p.todayTarget)} ${n.unit}`;
        $('#chk-' + n.id).hidden = p.status !== 'month-done';
        row.classList.toggle('met', p.status === 'today-met' || p.status === 'month-done');
        setSliderUI(n.id, p.todayDone, max, n.slider.step, p.status === 'month-done' ? null : p.todayTarget);
      } else {
        const sw = $('#sw-' + n.id);
        const on = p.todayDone >= 1;
        sw.setAttribute('aria-checked', on ? 'true' : 'false');
        sw.disabled = p.status === 'not-today';
        sw.dataset.status = p.status;
      }
    }

    // жаттау: белгілер
    const memo = state.memo;
    const ticks = L.juzTicks(memo);
    const ms2 = L.memoStats(memo);
    $('#juz-head').textContent = `30-пара · ${ms2.surahs} / ${ms2.totalSurahs}`;
    for (const [num] of JUZ30) $('#jz-' + num).setAttribute('aria-checked', ticks[num] ? 'true' : 'false');
    let yDone = 0;
    for (const y of YFK) {
      const on = (Number(memo[y.id]) || 0) >= y.max;
      if (on) yDone++;
      $('#yk-' + y.id).setAttribute('aria-checked', on ? 'true' : 'false');
    }
    fr.memo = [(ms2.surahs + yDone) / (ms2.totalSurahs + YFK.length)];
    const pz = L.prizes(state);
    $('#badge-watch').classList.toggle('on', pz.bonus.smartWatch);
    $('#badge-kindle').classList.toggle('on', pz.bonus.kindle);

    for (const c of CATEGORIES) {
      const list = fr[c.id];
      const f = list.length ? list.reduce((a, b) => a + b, 0) / list.length : 1;
      const b = $('#cat-' + c.id);
      setRing(b, f);
      b.classList.toggle('done', f >= 1 - 1e-9);
    }
  }

  // ---------- #day: өзгерту ----------
  function setNorm(normId, value) {
    const n = NORM_BY_ID[normId];
    const key = sel;
    const month = L.monthOf(key, months());
    if (!month || L.target(n, month) == null) return;
    if (n.kind !== 'count' && L.dayPlan(n, month, key, st().days).status === 'not-today') return;
    let v = Math.max(0, Number(value) || 0);
    v = n.step < 1 ? Math.round(v * 4) / 4 : Math.round(v);
    if (n.kind !== 'count') v = v ? 1 : 0;
    const prev = store.setValue(key, normId, v);
    if (prev === v) { renderDay(); return; }
    const now = Date.now();
    if (!burst || burst.key !== key || burst.normId !== normId || now > burst.until) burst = { key, normId, orig: prev, until: 0 };
    burst.until = now + 4000;
    const orig = burst.orig;
    renderDay();
    renderMonth();
    if (v === orig) hideToast();
    else {
      const delta = v - orig;
      const msg = n.kind === 'count'
        ? `${delta > 0 ? '+' : '−'}${fmtNum(n, Math.abs(delta))} ${n.unit}`
        : `${n.short} · ${delta > 0 ? 'орындалды' : 'алынды'}`;
      showToast(msg, () => {
        const cur = Number((st().days[key] || {})[normId]) || 0;
        store.setValue(key, normId, orig);
        burst = null;
        renderDay();
        renderMonth();
        hooks.onData && hooks.onData(normId, orig - cur, key);
      });
    }
    hooks.onData && hooks.onData(normId, v - prev, key);
  }

  function toggleMemo(el) {
    const memo = st().memo;
    let patch, name, on;
    if (el.dataset.num) {
      const num = el.dataset.num;
      const map = { ...L.juzTicks(memo) };
      on = !map[num];
      if (on) map[num] = 1; else delete map[num];
      patch = { juz30: map };
      name = JUZ30.find((r) => String(r[0]) === num)[1];
    } else {
      const y = YFK.find((x) => x.id === el.dataset.y);
      on = (Number(memo[y.id]) || 0) < y.max;
      patch = { [y.id]: on ? y.max : 0 };
      name = y.label;
    }
    const prevPatch = el.dataset.num ? { juz30: { ...L.juzTicks(memo) } } : { [el.dataset.y]: Number(memo[el.dataset.y]) || 0 };
    store.setMemo(patch);
    hooks.onMemo && hooks.onMemo();
    renderDay();
    renderMonth();
    showToast(`${name} · ${on ? 'белгіленді' : 'алынды'}`, () => { store.setMemo(prevPatch); renderDay(); renderMonth(); });
  }

  /** Ползунок қозғалғанда: сан мен толтыру бірден жаңарады (сақтау change-те). */
  function liveUpdate(id, v) {
    const n = NORM_BY_ID[id];
    showNum($('#num-' + id), v, n ? (x) => fmtNum(n, x) : (x) => String(Math.round(x)));
    const sl = $('#sl-' + id);
    const max = Number(sl.max) || 1;
    sl.style.setProperty('--r', Math.min(1, v / max).toFixed(4));
    const row = $('#row-' + id);
    const tgt = Number(row.dataset.target) || 0;
    row.classList.toggle('met', n ? tgt > 0 && v >= tgt : v >= max);
  }

  const body = $('#cat-body');
  body.addEventListener('pointerdown', (e) => {
    const r = e.target.closest('.range');
    if (r) dragging = r.dataset.id;
  });
  // change оқиғасы pointerup-тан кейін келеді: dragging-ті кешіктіріп тазалаймыз (әйтпесе render ползунокты ескі мәнге қайтарады)
  const endDrag = () => { if (dragging) setTimeout(() => { dragging = null; }, 80); };
  document.addEventListener('pointerup', endDrag);
  document.addEventListener('pointercancel', endDrag);

  body.addEventListener('input', (e) => {
    const r = e.target.closest('.range');
    if (r) liveUpdate(r.dataset.id, Number(r.value));
  });
  body.addEventListener('change', (e) => {
    const r = e.target.closest('.range');
    if (!r) return;
    const id = r.dataset.id;
    dragging = null;
    if (NORM_BY_ID[id]) {
      // ұшында жіберілді -> максимум екі есе өседі, мән сақталады
      const mx = Number(r.max);
      if (Number(r.value) >= mx - 1e-9 && mx > 0) { expanded[id] = Math.max(expanded[id] || 0, L.expandMax(mx)); expandAnim.add(id); }
    }
    setNorm(id, Number(r.value));
  });
  body.addEventListener('click', (e) => {
    const num = e.target.closest('.num');
    if (num) {
      const id = num.dataset.id;
      const inp = $('#in-' + id);
      const v = curVal(id);
      inp.value = v ? String(v) : '';
      inp.dataset.cancel = '';
      num.hidden = true;
      inp.hidden = false;
      inp.focus();
      inp.select();
      return;
    }
    const mchip = e.target.closest('.jchip, .ychip');
    if (mchip) { toggleMemo(mchip); return; }
    const tile = e.target.closest('.tile');
    if (tile && !tile.disabled) setNorm(tile.dataset.norm, curVal(tile.dataset.norm) ? 0 : 1);
  });
  body.addEventListener('keydown', (e) => {
    const inp = e.target.closest('.num-in');
    if (!inp) return;
    if (e.key === 'Enter') inp.blur();
    else if (e.key === 'Escape') { e.stopPropagation(); inp.dataset.cancel = '1'; inp.blur(); }
  });
  body.addEventListener('focusout', (e) => {
    const inp = e.target.closest('.num-in');
    if (!inp || inp.hidden) return;
    const id = inp.dataset.id;
    const cancelled = inp.dataset.cancel === '1';
    const raw = String(inp.value).trim().replace(/¼/g, '.25').replace(/½/g, '.5').replace(/¾/g, '.75').replace(',', '.').replace(/[^\d.]/g, '');
    const v = parseFloat(raw);
    inp.hidden = true;
    $('#num-' + id).hidden = false;
    if (cancelled || !Number.isFinite(v)) { renderDay(); return; }
    setNorm(id, v);
  });

  $('#cats').addEventListener('click', (e) => {
    const b = e.target.closest('.pill');
    if (!b) return;
    cat = b.dataset.cat;
    renderDay();
  });
  $('#cats').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const ids = CATEGORIES.map((c) => c.id);
    const i = (ids.indexOf(cat) + (e.key === 'ArrowRight' ? 1 : -1) + ids.length) % ids.length;
    cat = ids[i];
    renderDay();
    $('#cat-' + cat).focus();
  });

  $('#date-prev').addEventListener('click', () => selectDate(D.addDays(sel, -1)));
  $('#date-next').addEventListener('click', () => selectDate(D.addDays(sel, 1)));
  $('#date-input').addEventListener('click', (e) => { try { e.target.showPicker && e.target.showPicker(); } catch (err) { /* рұқсат жоқ */ } });
  $('#date-input').addEventListener('change', (e) => { if (e.target.value) selectDate(e.target.value); });

  // ---------- #month ----------
  function buildChips() {
    $('#part-chips').innerHTML = PARTS.map((p) =>
      `<button type="button" class="chip" id="chip-${p.id}" data-part="${p.id}" aria-pressed="false" aria-label="${esc(p.label)}"><span class="chip-ring">${ring(40, 17.5, 2.2)}${glyph(p.id)}</span><span class="chip-pct" id="cpct-${p.id}">0</span></button>`).join('');
  }
  function partCompletion(part, month) {
    const v = part.norms.map((id) => L.completion(NORM_BY_ID[id], month, st().days)).filter((x) => x != null);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0;
  }
  function captionFor(part, month) {
    if (part.norms.length === 1) {
      const n = NORM_BY_ID[part.norms[0]];
      const t = L.target(n, month);
      if (t == null) return part.label;
      return `${n.short} · ${fmtNum(n, L.doneInMonth(n, month, st().days))} / ${fmtNum(n, t)} ${n.unit}`;
    }
    return `${part.label} · ${Math.round(partCompletion(part, month) * 100)} %`;
  }

  function renderMonth() {
    const state = st();
    const ms = months();
    monthIdx = Math.max(0, Math.min(ms.length - 1, monthIdx));
    const month = ms[monthIdx];
    if (!$('#part-chips').firstChild) buildChips();
    $('#m-label').textContent = month.label;
    $('#m-prev').disabled = monthIdx <= 0;
    $('#m-next').disabled = monthIdx >= ms.length - 1;
    const mp = L.monthProgress(month, state.days);
    setNum($('#m-pct'), mp.mean * 100);
    const gold = L.isGold(month, state.days);
    const pr = $('#m-prize');
    pr.textContent = `${MONTH_PRIZE / 1000}K`;
    pr.classList.toggle('won', gold);
    pr.setAttribute('aria-label', gold ? 'Gold алынды' : 'Gold жолда');
    for (const p of PARTS) {
      const f = partCompletion(p, month);
      const b = $('#chip-' + p.id);
      setRing(b, f);
      $('#cpct-' + p.id).textContent = Math.round(f * 100);
      b.setAttribute('aria-pressed', focusedPart === p.id ? 'true' : 'false');
      b.classList.toggle('on', focusedPart === p.id);
    }
    $('#part-cap').textContent = focusedPart ? captionFor(PART_BY_ID[focusedPart], month) : '';
    if (sheetOpen) renderSheet();
  }

  function setMonth(i) {
    const n = months().length;
    const next = Math.max(0, Math.min(n - 1, i));
    if (next === monthIdx) return;
    monthIdx = next;
    renderMonth();
    hooks.onMonth && hooks.onMonth(monthIdx);
  }
  $('#m-prev').addEventListener('click', () => setMonth(monthIdx - 1));
  $('#m-next').addEventListener('click', () => setMonth(monthIdx + 1));

  function setFocus(id) {
    focusedPart = id;
    renderMonth();
    hooks.onFocusPart && hooks.onFocusPart(id);
  }
  $('#part-chips').addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (b) setFocus(focusedPart === b.dataset.part ? null : b.dataset.part);
  });

  // ---------- Толығырақ (төменгі парақ) ----------
  const strip = createDayStrip($('#sheet-strip'), (key) => { closeSheet(true); selectDate(key); gotoScreen(0); });
  function renderSheet() {
    const state = st();
    const ms = months();
    const today = todayKey();
    const month = ms[monthIdx];
    $('#sheet-title').textContent = month.label;
    $('#sheet-rows').innerHTML = NORMS.filter((n) => L.target(n, month) != null).map((n) => {
      const tgt = L.target(n, month);
      const done = L.doneInMonth(n, month, state.days);
      const frac = Math.min(1, done / tgt);
      return `<li class="mr${frac >= 1 - 1e-9 ? ' full' : ''}" id="mr-${n.id}"><span class="mr-name">${esc(n.short)}</span><span class="mr-val">${fmtNum(n, done)} / ${fmtNum(n, tgt)}</span><span class="mr-bar" aria-hidden="true"><i style="transform:scaleX(${frac.toFixed(3)})"></i></span></li>`;
    }).join('');
    const cells = [];
    for (let k = month.start; k <= month.windowEnd; k = D.addDays(k, 1)) {
      const future = k > today;
      cells.push({ key: k, future, today: k === today, selected: k === sel, score: future ? null : L.dayScore(k, state), label: D.kkDate(k) });
    }
    strip.draw(cells);
    const sk = L.streaks(today, state);
    $('#sheet-kpis').innerHTML = `<div class="kpi"><b>${sk.current}</b><span>қатарынан</span></div><div class="kpi"><b>${sk.best}</b><span>ең ұзақ</span></div><div class="kpi"><b>${sk.logged}</b><span>күн жазылды</span></div>`;
  }
  let sheetTimer = 0;
  function openSheet() {
    const sheet = $('#sheet');
    clearTimeout(sheetTimer);
    sheetOpen = true;
    sheet.hidden = false;
    renderSheet();
    requestAnimationFrame(() => sheet.classList.add('open'));
    $('#sheet-close').focus({ preventScroll: true });
  }
  function closeSheet(silent) {
    if (!sheetOpen) return;
    const sheet = $('#sheet');
    sheetOpen = false;
    sheet.classList.remove('open');
    clearTimeout(sheetTimer);
    sheetTimer = setTimeout(() => { if (!sheetOpen) sheet.hidden = true; }, reduced() ? 0 : 320);
    if (reduced()) sheet.hidden = true;
    if (!silent) $('#more-btn').focus({ preventScroll: true });
  }
  $('#more-btn').addEventListener('click', openSheet);
  $('#sheet-close').addEventListener('click', () => closeSheet());
  $('#sheet-scrim').addEventListener('click', () => closeSheet());

  // ---------- баптаулар ----------
  const dlg = $('#settings');
  function renderSettings() {
    const ms = months();
    const v = { 'set-start': ms[0].start, 'set-rajab-end': ms[0].end, 'set-shaban-end': ms[1].end, 'set-ramadan-end': ms[2].end, 'set-window-end': ms[2].windowEnd };
    for (const [id, val] of Object.entries(v)) {
      const el = $('#' + id);
      if (document.activeElement !== el) el.value = val;
    }
  }
  $('#gear').addEventListener('click', () => {
    renderSettings();
    $('#data-msg').textContent = '';
    $('#import-confirm').hidden = true;
    try { dlg.showModal(); } catch (e) { dlg.setAttribute('open', ''); }
  });
  const closeDlg = () => { try { dlg.close(); } catch (e) { dlg.removeAttribute('open'); } $('#gear').focus({ preventScroll: true }); };
  $('#settings-close').addEventListener('click', closeDlg);
  dlg.addEventListener('click', (e) => { if (e.target === dlg) closeDlg(); });

  $('#set-grid').addEventListener('change', () => {
    const g = (id) => $('#' + id).value;
    const vals = [g('set-start'), g('set-rajab-end'), g('set-shaban-end'), g('set-ramadan-end'), g('set-window-end')];
    const err = $('#set-err');
    if (vals.some((x) => !D.isKey(x))) { err.textContent = 'Барлық күнді толтыр'; err.hidden = false; return; }
    const [s, re, se, me, we] = vals;
    const next = {
      rajab: { start: s, end: re },
      shaban: { start: D.addDays(re, 1), end: se },
      ramadan: { start: D.addDays(se, 1), end: me, windowEnd: we },
    };
    const probe = L.getMonths({ months: next });
    const msg = L.validateMonths(probe);
    if (msg) { err.textContent = msg; err.hidden = false; return; }
    err.hidden = true;
    store.setMonths(next);
    builtKey = '';
    selectDate(sel);
    render();
    hooks.onData && hooks.onData(null, 0, sel);
  });

  function setSaveStatus(s) {
    const text = STATUS_TEXT[s.kind] ? STATUS_TEXT[s.kind](s.time) : '';
    $('#gear').dataset.kind = s.kind;
    $('#save-status-long').textContent = text;
  }

  const msg = (t) => { $('#data-msg').textContent = t; };
  $('#export-btn').addEventListener('click', () => {
    const box = $('#data-box');
    const text = store.exportJSON();
    box.value = text;
    let p;
    try { p = navigator.clipboard.writeText(text); } catch (e) { p = Promise.reject(e); }
    Promise.resolve(p).then(
      () => msg('Көшірілді'),
      () => { box.focus(); box.select(); msg('Мәтін таңдалды — Ctrl+C'); }
    );
  });
  $('#import-btn').addEventListener('click', () => {
    if (!$('#data-box').value.trim()) { msg('JSON-ды өріске қой'); $('#data-box').focus(); return; }
    $('#import-confirm').hidden = false;
    $('#import-yes').focus();
  });
  $('#import-no').addEventListener('click', () => { $('#import-confirm').hidden = true; });
  $('#import-yes').addEventListener('click', () => {
    const err = store.importJSON($('#data-box').value);
    $('#import-confirm').hidden = true;
    if (err) { msg(err); return; }
    builtKey = '';
    selectDate(sel);
    render();
    hooks.onData && hooks.onData(null, 0, sel);
    hooks.onMemo && hooks.onMemo();
    msg('Жүктелді');
  });

  // ---------- export (claude:export) ----------
  window.addEventListener('claude:export', (e) => {
    try {
      const state = st();
      const ms = months();
      const today = D.clampKey(todayKey(), range().start, range().end);
      const month = L.monthOf(today, ms) || L.currentMonth(today, ms);
      const rows = [];
      for (const n of NORMS) {
        const p = L.dayPlan(n, month, today, state.days);
        if (!p) continue;
        const info = L.paceInfo(n, month, today, state.days);
        rows.push({
          'Норма': n.label,
          'Бүгін': p.todayDone,
          'Бүгінгі норма': p.kind === 'count' ? p.todayTarget : p.kind === 'day' ? (p.status === 'not-today' ? 0 : 1) : 1,
          'Ай': `${info.done} / ${p.target}`,
        });
      }
      e.detail && e.detail.setRows && e.detail.setRows('#cat-body', rows);
    } catch (err) { /* экспорт міндетті емес */ }
  });

  // ---------- public ----------
  function render() {
    renderDay();
    renderMonth();
    renderSettings();
  }

  const r0 = range();
  sel = D.clampKey(todayKey(), r0.start, r0.end);
  monthIdx = Math.max(0, months().findIndex((m) => m.id === L.currentMonth(todayKey(), months()).id));
  document.documentElement.dataset.screen = '0';

  return {
    render,
    renderAll: render,
    setSaveStatus,
    selectDate,
    /** Сахна фокусты өзі тастағанда (сүйреу, қос шерту): белгі мен жазуды тазалау, сахнаны қайта шақырмай. */
    clearFocus() { if (focusedPart) { focusedPart = null; renderMonth(); } },
    goto: gotoScreen,
    snapshot: () => ({ screen, cat, date: sel, month: monthIdx }),
    restore(s) {
      if (!s) return;
      if (CATEGORIES.some((c) => c.id === s.cat)) cat = s.cat;
      if (Number.isInteger(s.month) && s.month >= 0 && s.month < 3) monthIdx = s.month;
      else if (s.monthTab) { const i = ['rajab', 'shaban', 'ramadan'].indexOf(s.monthTab); if (i >= 0) monthIdx = i; }
      const d = s.date || s.selectedDate;
      if (d && D.isKey(d)) sel = d;
      const r = range();
      sel = D.clampKey(sel, r.start, r.end);
    },
    get screen() { return screenIndex(); },
    get selected() { return sel; },
    get monthIndex() { return monthIdx; },
    get focusedPart() { return focusedPart; },
    showToast,
  };
}
