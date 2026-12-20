// DOM көрінісі мен оқиғалар. Деректер мәтін ретінде келеді — HTML-ге escape арқылы немесе textContent арқылы ғана қойылады.
import { NORMS, NORM_BY_ID, PARTS, PART_BY_ID, GLYPHS, JUZ30, YFK, MONTH_PRIZE, SMART_WATCH_PRIZE, KINDLE_PRIZE } from './data.js';
import * as L from './logic.js';
import * as D from './dates.js';
import { createHeatmap, normBarsHTML } from './charts.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let nf;
try { nf = new Intl.NumberFormat('kk-KZ', { maximumFractionDigits: 2 }); } catch (e) { nf = new Intl.NumberFormat('ru-RU'); }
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

const STATUS_TEXT = {
  saved: (t) => 'Бұлтта сақталды' + (t ? ' · ' + String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0') : ''),
  saving: () => 'Сақталуда…',
  offline: () => 'Желі жоқ — кейін сақталады',
  local: () => 'Жергілікті режим',
  connecting: () => 'Қосылуда…',
  quota: () => 'Бұлт квотасы толды',
  error: () => 'Сақтау қатесі',
};

export function createUI({ store, hooks = {} }) {
  const root = document;
  let sel = '';
  let monthTab = 'rajab';
  let rowsMonth = '';
  const numState = new WeakMap();
  let toastTimer = 0;
  let lastToast = null;

  const st = () => store.state;
  const months = () => L.getMonths(st().settings);
  const todayKey = () => D.todayKey();

  // ---------- helpers ----------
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
      b.className = 'btn undo';
      b.textContent = 'Қайтару';
      b.addEventListener('click', () => { undo(); box.innerHTML = ''; clearTimeout(toastTimer); });
      el.append(b);
    }
    box.append(el);
    lastToast = el;
    toastTimer = setTimeout(() => { if (el.parentNode) el.remove(); }, 6000);
  }

  // ---------- selection ----------
  function range() { return L.marathonRange(months()); }
  function selectDate(key, opts = {}) {
    const r = range();
    sel = D.clampKey(D.isKey(key) ? key : todayKey(), r.start, r.end);
    renderToday();
    renderStats();
    if (opts.scroll) $('#today').scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
  }

  // ---------- hero ----------
  function renderHero() {
    const state = st();
    const ms = months();
    const today = todayKey();
    const r = range();
    const cm = L.currentMonth(today, ms);
    let line;
    if (today < r.start) line = 'Марафон ' + D.kkDay(r.start) + ' күні басталады';
    else if (today > r.end) line = 'Марафон аяқталды';
    else {
      const n = Math.min(D.daysInclusive(cm.start, today), D.daysInclusive(cm.start, cm.end));
      line = `${cm.label} · ${n}-күн / ${D.daysInclusive(cm.start, cm.end)} · ${D.kkDate(today)}`;
    }
    $('#hero-line').textContent = line;

    // бүгінгі нормалар
    const dm = L.monthOf(D.clampKey(today, r.start, r.end), ms) || cm;
    let active = 0, done = 0;
    for (const n of NORMS) {
      const p = L.dayPlan(n, dm, D.clampKey(today, r.start, r.end), state.days);
      if (!p || p.status === 'not-today') continue;
      active++;
      if (p.status === 'today-met' || p.status === 'today-done' || p.status === 'month-done') done++;
    }
    $('#hero-status').textContent = `Бүгін орындалды: ${done} / ${active} норма`;

    const mp = L.monthProgress(cm, state.days);
    setNum($('#hero-pct'), mp.mean * 100);
    setBar($('#hero-bar'), mp.mean);
    $('#hero-prog-label').textContent = `${cm.label}: Gold жолындағы орташа орындалу`;
    const gold = L.isGold(cm, state.days);
    const chip = $('#hero-prize');
    chip.textContent = `${MONTH_PRIZE / 1000}K · ${gold ? 'алынды' : 'жолда'}`;
    chip.classList.toggle('won', gold);

    // өткен күндер бос болса — жұмсақ ескерту
    let anyPast = false, pastDays = 0;
    for (let k = r.start; k < today && k <= r.end; k = D.addDays(k, 1)) {
      pastDays++;
      if (state.days[k] && Object.keys(state.days[k]).length) { anyPast = true; break; }
    }
    $('#hero-note').hidden = !(pastDays > 0 && !anyPast);
  }

  // ---------- today ----------
  function rowHTML(n) {
    const lab = esc(n.label);
    let ctrl;
    if (n.kind === 'count') {
      const quick = n.quick
        .map((q) => `<button class="btn q" type="button" data-act="add" data-norm="${n.id}" data-step="${q}" aria-label="${lab} +${fmtNum(n, q)} ${n.unit}">+${fmtNum(n, q)}</button>`)
        .join('');
      ctrl = `<div class="ctrl"><button class="btn icon" type="button" data-act="sub" data-norm="${n.id}" aria-label="${lab}: азайту">&minus;</button>
        <input class="val-in" id="in-${n.id}" data-norm="${n.id}" type="text" inputmode="decimal" autocomplete="off" aria-label="${lab}, ${n.unit}">${quick}</div>`;
    } else {
      ctrl = `<div class="ctrl"><button class="sw" type="button" role="switch" aria-checked="false" id="sw-${n.id}" data-act="toggle" data-norm="${n.id}" aria-label="${lab}: орындалды"><i></i></button><span class="sw-text" id="swt-${n.id}"></span></div>`;
    }
    const hint = n.hint ? ` <span class="hint">(${esc(n.hint)})</span>` : '';
    return `<li class="norm" id="row-${n.id}" data-norm="${n.id}" data-kind="${n.kind}">
      <div class="norm-head">${glyph(n.part)}<div class="norm-title"><b>${lab}${hint}</b><span class="norm-status" id="st-${n.id}"></span></div>
      <span class="norm-val"><b id="val-${n.id}">0</b><small id="of-${n.id}"></small></span></div>
      <div class="bar" aria-hidden="true"><i id="bar-${n.id}"></i></div>${ctrl}</li>`;
  }

  function statusText(n, p, isToday) {
    const when = isToday ? 'Бүгінгі норма' : 'Күндік норма';
    if (p.kind === 'count') {
      if (p.status === 'month-done') return 'Айлық норма орындалды';
      if (p.status === 'today-met') return `${when} орындалды · қалды ${fmtNum(n, p.remaining)} ${n.unit}`;
      return `${when}: ${fmtNum(n, p.todayTarget)} ${n.unit} · қалды ${fmtNum(n, p.remaining)} ${n.unit}`;
    }
    if (p.kind === 'day') {
      if (p.status === 'not-today') return 'Бұл күн Рамазан күндеріне кірмейді';
      const left = `Қалды ${p.needed} күн · ${p.slotsLeft} күн ішінде`;
      if (p.status === 'today-done') return isToday ? 'Бүгін орындалды · ' + left : 'Орындалды · ' + left;
      if (p.status === 'month-done') return 'Айлық норма орындалды';
      if (p.status === 'must') return 'Міндетті күн · ' + left;
      return left;
    }
    if (p.status === 'today-done') return 'Осы айға белгіленді';
    if (p.status === 'month-done') return 'Бұл айда орындалған';
    return 'Айына бір рет — белгілесең жеткілікті';
  }

  function renderToday() {
    const state = st();
    const ms = months();
    const today = todayKey();
    const r = range();
    if (!sel) sel = D.clampKey(today, r.start, r.end);
    const month = L.monthOf(sel, ms) || L.currentMonth(sel, ms);
    const isToday = sel === today;

    const input = $('#date-input');
    input.min = r.start; input.max = r.end;
    if (input.value !== sel) input.value = sel;
    $('#date-label').textContent = (isToday ? 'Бүгін · ' : '') + D.kkDate(sel);
    $('#date-prev').disabled = sel <= r.start;
    $('#date-next').disabled = sel >= r.end;
    $('#day-sub').textContent = `${month.label}, ${Math.min(D.daysInclusive(month.start, sel), D.daysInclusive(month.start, month.windowEnd))}-күн`;

    const list = NORMS.filter((n) => L.target(n, month) != null);
    const ul = $('#norms');
    if (rowsMonth !== month.id) {
      ul.innerHTML = list.map(rowHTML).join('');
      rowsMonth = month.id;
    }
    for (const n of list) {
      const p = L.dayPlan(n, month, sel, state.days);
      const li = $('#row-' + n.id);
      li.dataset.status = p.status;
      $('#st-' + n.id).textContent = statusText(n, p, isToday);
      const val = $('#val-' + n.id);
      const of = $('#of-' + n.id);
      const bar = $('#bar-' + n.id);
      if (p.kind === 'count') {
        setNum(val, p.todayDone, (v) => fmtNum(n, v));
        of.textContent = p.status === 'month-done' ? ` ${n.unit}` : ` / ${fmtNum(n, p.todayTarget)} ${n.unit}`;
        setBar(bar, p.todayTarget > 0 ? p.todayDone / p.todayTarget : p.status === 'month-done' ? 1 : 0);
        const inp = $('#in-' + n.id);
        if (document.activeElement !== inp) inp.value = p.todayDone ? fmtNum(n, p.todayDone).replace(/\s/g, '') : '0';
        $$('[data-act="sub"]', li).forEach((b) => (b.disabled = p.todayDone <= 0));
      } else {
        const monthDone = p.before + p.todayDone;
        setNum(val, monthDone);
        of.textContent = ` / ${p.target} ${n.kind === 'once' ? 'рет' : n.unit}`;
        setBar(bar, p.target ? Math.min(1, monthDone / p.target) : 0);
        const sw = $('#sw-' + n.id);
        const on = p.todayDone >= 1;
        sw.setAttribute('aria-checked', on ? 'true' : 'false');
        sw.disabled = p.status === 'not-today';
        $('#swt-' + n.id).textContent = p.status === 'not-today' ? 'Бұл күні белгіленбейді' : on ? 'Орындалды' : isToday ? 'Бүгін орындадым' : 'Осы күні орындадым';
      }
    }
  }

  function setNorm(normId, value, label) {
    const n = NORM_BY_ID[normId];
    const key = sel;
    const month = L.monthOf(key, months());
    if (!month || L.target(n, month) == null) return;
    if (n.kind !== 'count' && L.dayPlan(n, month, key, st().days).status === 'not-today') return;
    let v = Math.max(0, Number(value) || 0);
    v = n.step < 1 ? Math.round(v * 4) / 4 : Math.round(v);
    if (n.kind !== 'count') v = v ? 1 : 0;
    const prev = store.setValue(key, normId, v);
    if (prev === v) { renderToday(); return; }
    const delta = v - prev;
    const part = PART_BY_ID[n.part];
    let msg;
    if (n.kind === 'count') msg = `${delta > 0 ? '+' : '−'}${fmtNum(n, Math.abs(delta))} ${n.unit} · ${part.label} ${delta > 0 ? part.verb : 'кері шегінді'}`;
    else msg = delta > 0 ? `${n.label} орындалды · ${part.label} ${part.verb}` : `${n.label} белгісі алынды`;
    render();
    showToast(msg, () => { store.setValue(key, normId, prev); render(); hooks.onData && hooks.onData(normId, -delta, key); });
    hooks.onData && hooks.onData(normId, delta, key);
  }

  function curVal(normId) {
    return Number((st().days[sel] || {})[normId]) || 0;
  }

  $('#norms').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const id = b.dataset.norm;
    const n = NORM_BY_ID[id];
    if (b.dataset.act === 'add') setNorm(id, curVal(id) + Number(b.dataset.step));
    else if (b.dataset.act === 'sub') setNorm(id, curVal(id) - n.step);
    else if (b.dataset.act === 'toggle') setNorm(id, curVal(id) ? 0 : 1);
  });
  $('#norms').addEventListener('change', (e) => {
    const inp = e.target.closest('.val-in');
    if (!inp) return;
    const raw = String(inp.value).trim().replace(',', '.').replace(/[^\d.]/g, '');
    const v = parseFloat(raw);
    setNorm(inp.dataset.norm, Number.isFinite(v) ? v : 0);
    inp.value = fmtNum(NORM_BY_ID[inp.dataset.norm], curVal(inp.dataset.norm)).replace(/\s/g, '');
  });
  $('#norms').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.classList.contains('val-in')) e.target.blur();
  });

  $('#date-prev').addEventListener('click', () => selectDate(D.addDays(sel, -1)));
  $('#date-next').addEventListener('click', () => selectDate(D.addDays(sel, 1)));
  $('#date-input').addEventListener('change', (e) => { if (e.target.value) selectDate(e.target.value); });
  $('#hero-pick').addEventListener('click', () => {
    $('#today').scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' });
    const inp = $('#date-input');
    inp.focus({ preventScroll: true });
    try { inp.showPicker && inp.showPicker(); } catch (err) { /* кейбір браузерлер рұқсат бермейді */ }
  });

  // ---------- month ----------
  function paceChip(n, month, info) {
    const tgt = L.target(n, month);
    if (n.kind === 'once') return info.done >= 1 ? ['ok', 'орындалды'] : info.phase === 'future' ? ['wait', 'күтуде'] : ['wait', 'әлі жоқ'];
    if (info.done >= tgt - 1e-9) return ['ok', 'орындалды'];
    if (info.phase === 'future') return ['wait', 'күтуде'];
    if (info.phase === 'past') return ['late', `жетпеді ${fmtNum(n, tgt - info.done)} ${n.unit}`];
    const diff = info.expected - info.done;
    const tol = n.kind === 'day' ? 1 : n.step < 1 ? 0.25 : 0.5;
    if (diff >= tol) return ['late', `артта ${fmtNum(n, n.step < 1 ? Math.ceil(diff * 4) / 4 : Math.ceil(diff))} ${n.unit}`];
    const ahead = info.done - info.expected;
    if (ahead >= Math.max(n.kind === 'day' ? 1 : n.step < 1 ? 0.25 : 1, tgt * 0.03)) return ['ahead', `алда ${fmtNum(n, n.step < 1 ? Math.floor(ahead * 4) / 4 : Math.floor(ahead))} ${n.unit}`];
    return ['ok', 'кестеде'];
  }

  function renderMonth() {
    const state = st();
    const ms = months();
    const today = todayKey();
    const month = ms.find((m) => m.id === monthTab) || ms[0];
    $$('#month-tabs .tab').forEach((t) => {
      const on = t.dataset.month === month.id;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      t.classList.toggle('on', on);
    });
    const mp = L.monthProgress(month, state.days);
    const gold = L.isGold(month, state.days);
    $('#month-head').textContent = `Gold: ${mp.done} / ${mp.total} норма · ${MONTH_PRIZE / 1000}K${gold ? ' · алынды' : ''}`;
    $('#month-body').innerHTML = NORMS.filter((n) => L.target(n, month) != null)
      .map((n) => {
        const info = L.paceInfo(n, month, today, state.days);
        const tgt = L.target(n, month);
        const frac = Math.min(1, info.done / tgt);
        const [cls, txt] = paceChip(n, month, info);
        const unit = n.kind === 'once' ? 'рет' : n.unit;
        return `<li class="mrow" id="mrow-${n.id}"><div class="mrow-top">${glyph(n.part)}<b>${esc(n.label)}</b><span class="mrow-val">${fmtNum(n, info.done)} / ${fmtNum(n, tgt)} ${unit}</span></div>
          <div class="bar" aria-hidden="true"><i style="transform:scaleX(${frac.toFixed(3)})"></i></div>
          <div class="mrow-bot"><span class="pace ${cls}">${esc(txt)}</span><span class="pct">${Math.round(frac * 100)}%</span></div></li>`;
      }).join('');

    const pz = L.prizes(state);
    const strip = pz.months.map((m, i) => {
      const mm = ms[i];
      const prog = Math.round(L.monthProgress(mm, state.days).mean * 100);
      return `<div class="prize${m.gold ? ' won' : ''}"><b>${MONTH_PRIZE / 1000}K</b><span>${mm.label}</span><small>${m.gold ? 'алынды' : prog + '% · жолда'}</small></div>`;
    }).join('');
    const b = pz.bonus;
    $('#prizes').innerHTML = `<div class="prize-strip">${strip}</div>
      <p class="muted small">Бонус: үш ай Gold және 30-пара жатталса — Smart Watch ${SMART_WATCH_PRIZE / 1000}K ${b.smartWatch ? '(орындалды)' : '(әлі жоқ)'}; бұған Ясин, Фатх, Кәһф қосылса — Kindle ${KINDLE_PRIZE / 1000}K ${b.kindle ? '(орындалды)' : '(әлі жоқ)'}. Жиналған Gold: ${pz.earned / 1000}K.</p>`;
  }
  $('#month-tabs').addEventListener('click', (e) => {
    const t = e.target.closest('.tab');
    if (!t) return;
    monthTab = t.dataset.month;
    renderMonth();
  });
  $('#month-tabs').addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const ids = ['rajab', 'shaban', 'ramadan'];
    const i = ids.indexOf(monthTab) + (e.key === 'ArrowRight' ? 1 : -1);
    monthTab = ids[(i + 3) % 3];
    renderMonth();
    $('#tab-' + monthTab).focus();
  });

  // ---------- tree ----------
  let partsBuilt = false;
  function buildParts() {
    $('#parts').innerHTML = PARTS.map((p) => {
      const names = p.norms.map((id) => NORM_BY_ID[id].short).join(', ');
      return `<li class="part" id="part-${p.id}">${glyph(p.id)}<div class="part-main"><b>${p.label}</b><span class="part-norms">${esc(names)}</span>
        <div class="bar thin" aria-hidden="true"><i id="pbar-${p.id}"></i></div></div>
        <span class="part-pct"><b id="ppct-${p.id}">0</b>%</span>
        <button class="btn" type="button" data-focus="${p.id}" id="focus-${p.id}" aria-pressed="false">Көрсету</button></li>`;
    }).join('');
    $('#plabels').innerHTML = PARTS.map((p) => `<div class="plabel" id="pl-${p.id}" hidden></div>`).join('');
    partsBuilt = true;
  }
  let focusedPart = null;
  $('#parts').addEventListener('click', (e) => {
    const b = e.target.closest('[data-focus]');
    if (!b) return;
    const id = b.dataset.focus;
    focusedPart = focusedPart === id ? null : id;
    $$('#parts [data-focus]').forEach((x) => {
      const on = x.dataset.focus === focusedPart;
      x.setAttribute('aria-pressed', on ? 'true' : 'false');
      x.textContent = on ? 'Қайтару' : 'Көрсету';
    });
    hooks.onFocusPart && hooks.onFocusPart(focusedPart);
  });
  function clearFocus() {
    if (!focusedPart) return;
    focusedPart = null;
    $$('#parts [data-focus]').forEach((x) => { x.setAttribute('aria-pressed', 'false'); x.textContent = 'Көрсету'; });
  }

  function renderTree() {
    if (!partsBuilt) buildParts();
    const gm = L.growthMap(st());
    for (const p of PARTS) {
      const g = L.partGrowth(p.id, gm);
      setNum($('#ppct-' + p.id), g * 100);
      setBar($('#pbar-' + p.id), g);
      const lab = $('#pl-' + p.id);
      lab.textContent = `${p.norms.map((id) => NORM_BY_ID[id].short).join(', ')} → ${p.label} · ${Math.round(g * 100)}%`;
    }
  }

  function setLabelPositions(map) {
    if (window.innerWidth < 1000) { hideLabels(); return; }
    const sec = document.querySelector('main > section');
    const frameLeft = sec ? Math.round(sec.getBoundingClientRect().right + 16) : 0;
    const topBar = ($('#topbar') ? $('#topbar').getBoundingClientRect().bottom : 0) + 8;
    const vw = window.innerWidth, vh = window.innerHeight;
    const items = [];
    for (const p of PARTS) {
      const el = $('#pl-' + p.id);
      const pos = map && map[p.id];
      if (!pos || !pos.visible) { el.hidden = true; continue; }
      el.hidden = false;
      const w = el.offsetWidth, h = el.offsetHeight;
      let x = pos.x + 12;
      if (x + w > vw - 8) x = pos.x - 12 - w; // оңға сыймаса — анкердің сол жағына
      x = Math.max(frameLeft + 8, Math.min(vw - w - 8, x));
      items.push({ el, x, y: pos.y - h / 2, w, h });
    }
    items.sort((a, b) => a.y - b.y);
    let prev = null;
    for (const it of items) {
      it.y = Math.max(topBar, it.y);
      if (prev && it.y < prev.y + prev.h + 6 && it.x < prev.x + prev.w && prev.x < it.x + it.w) it.y = prev.y + prev.h + 6;
      it.y = Math.min(vh - it.h - 8, it.y);
      it.el.style.transform = `translate(${Math.round(it.x)}px, ${Math.round(it.y)}px)`;
      prev = it;
    }
  }
  function hideLabels() { $$('.plabel').forEach((l) => (l.hidden = true)); }

  // ---------- stats ----------
  const heat = createHeatmap($('#heat'), (key) => selectDate(key, { scroll: true }));
  function renderStats() {
    const state = st();
    const ms = months();
    const r = range();
    const today = todayKey();
    const sk = L.streaks(today, state);
    $('#kpis').innerHTML = `<div class="kpi"><b>${sk.current}</b><span>қатарынан күн</span></div><div class="kpi"><b>${sk.best}</b><span>ең ұзақ қатар</span></div><div class="kpi"><b>${sk.logged}</b><span>жазылған күн</span></div>`;
    const off = D.weekday(r.start);
    const cells = [];
    const n = D.daysInclusive(r.start, r.end);
    for (let i = 0; i < n; i++) {
      const key = D.addDays(r.start, i);
      const m = L.monthOf(key, ms);
      const future = key > today;
      const idx = i + off;
      const first = m && key === m.start ? m.label : i === 0 && m ? m.label : null;
      cells.push({
        key, future, today: key === today, selected: key === sel,
        score: future ? null : L.dayScore(key, state),
        col: Math.floor(idx / 7), row: idx % 7, monthStart: first, label: D.kkDate(key),
      });
    }
    heat.draw(cells);

    const rows = NORMS.map((norm) => ({
      label: norm.short,
      pct: L.growth(norm, ms, state.days),
      bars: ms.map((m) => ({ label: m.label, frac: L.completion(norm, m, state.days) })),
    }));
    $('#nbars').innerHTML = normBarsHTML(rows);
  }

  // ---------- memo ----------
  let memoBuilt = false;
  function buildMemo() {
    $('#juz-chips').innerHTML = JUZ30.map(([num, name]) => `<button class="jchip s0" type="button" id="juz-${num}" data-num="${num}"><span class="jn">${num}</span><span>${name}</span><i class="jm" aria-hidden="true"></i></button>`).join('');
    $('#yfk').innerHTML = YFK.map((y) => `<div class="yrow" id="y-${y.id}"><div class="yrow-top"><b>${y.label}</b><span class="yval"><b id="yv-${y.id}">0</b> / ${y.max} аят</span></div>
      <div class="bar thin" aria-hidden="true"><i id="yb-${y.id}"></i></div>
      <div class="yctrl"><button class="btn icon" type="button" data-y="${y.id}" data-d="-1" aria-label="${y.label}: бір аят азайту">&minus;</button>
      <input class="range" type="range" id="yr-${y.id}" min="0" max="${y.max}" step="1" value="0" data-y="${y.id}" aria-label="${y.label}: жатталған аят саны">
      <button class="btn icon" type="button" data-y="${y.id}" data-d="1" aria-label="${y.label}: бір аят қосу">+</button></div></div>`).join('');
    memoBuilt = true;
  }
  const JSTATE = ['белгісіз', 'жаттап жүрмін', 'жатталды'];
  $('#juz-chips').addEventListener('click', (e) => {
    const b = e.target.closest('.jchip');
    if (!b) return;
    const num = b.dataset.num;
    const cur = Number((st().memo.juz30 || {})[num]) || 0;
    const j = { ...(st().memo.juz30 || {}) };
    const next = (cur + 1) % 3;
    if (next) j[num] = next; else delete j[num];
    store.setMemo({ juz30: j });
    renderMemo();
    renderMonth();
    hooks.onMemo && hooks.onMemo();
  });
  $('#yfk').addEventListener('click', (e) => {
    const b = e.target.closest('[data-d]');
    if (!b) return;
    const y = YFK.find((x) => x.id === b.dataset.y);
    const v = Math.max(0, Math.min(y.max, (Number(st().memo[y.id]) || 0) + Number(b.dataset.d)));
    store.setMemo({ [y.id]: v });
    renderMemo(); renderMonth();
  });
  $('#yfk').addEventListener('input', (e) => {
    const r = e.target.closest('.range');
    if (!r) return;
    store.setMemo({ [r.dataset.y]: Number(r.value) });
    renderMemo(); renderMonth();
  });

  function renderMemo() {
    if (!memoBuilt) buildMemo();
    const state = st();
    const ms = L.memoStats(state.memo);
    $('#juz-sum').textContent = `${ms.surahs} / ${ms.totalSurahs} сүре · ${ms.ayahs} / ${ms.totalAyahs} аят`;
    for (const [num, name] of JUZ30) {
      const s = Number((state.memo.juz30 || {})[num]) || 0;
      const b = $('#juz-' + num);
      b.className = 'jchip s' + s;
      b.setAttribute('aria-label', `${num}-сүре ${name}: ${JSTATE[s]}`);
      b.setAttribute('aria-pressed', s === 2 ? 'true' : 'false');
      $('.jm', b).innerHTML = s === 2 ? '<svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true"><path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>' : s === 1 ? '<span class="jdot"></span>' : '';
    }
    for (const y of YFK) {
      const v = Math.min(y.max, Number(state.memo[y.id]) || 0);
      setNum($('#yv-' + y.id), v);
      setBar($('#yb-' + y.id), v / y.max);
      const r = $('#yr-' + y.id);
      if (document.activeElement !== r) r.value = String(v);
    }
    const pz = L.prizes(state);
    const mark = (ok) => `<span class="tick${ok ? ' on' : ''}" aria-hidden="true">${ok ? '<svg viewBox="0 0 16 16" width="14" height="14"><path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>' : ''}</span><span class="sr">${ok ? 'орындалды' : 'орындалмады'}</span>`;
    const b = pz.bonus;
    const gc = pz.months.filter((x) => x.gold).length;
    $('#bonus').innerHTML = `
      <li class="bonus-item"><b>Smart Watch · ${SMART_WATCH_PRIZE / 1000}K</b><ul>
        <li>${mark(b.threeGold)}<span>3 ай Gold (${gc} / 3)</span></li>
        <li>${mark(b.juz30Done)}<span>30-пара жатталды (${ms.surahs} / ${ms.totalSurahs})</span></li></ul></li>
      <li class="bonus-item"><b>Kindle · ${KINDLE_PRIZE / 1000}K</b><ul>
        <li>${mark(b.threeGold)}<span>3 ай Gold</span></li>
        <li>${mark(b.juz30Done)}<span>30-пара</span></li>
        <li>${mark((Number(state.memo.yasin) || 0) >= 83)}<span>Ясин (83 аят)</span></li>
        <li>${mark((Number(state.memo.fath) || 0) >= 29)}<span>Фатх (29 аят)</span></li>
        <li>${mark((Number(state.memo.kahf) || 0) >= 110)}<span>Кәһф (110 аят)</span></li></ul></li>`;
  }

  // ---------- settings ----------
  function renderSettings() {
    const ms = months();
    const v = { 'set-start': ms[0].start, 'set-rajab-end': ms[0].end, 'set-shaban-end': ms[1].end, 'set-ramadan-end': ms[2].end, 'set-window-end': ms[2].windowEnd };
    for (const [id, val] of Object.entries(v)) {
      const el = $('#' + id);
      if (document.activeElement !== el) el.value = val;
    }
  }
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
    rowsMonth = '';
    selectDate(sel);
    render();
    hooks.onData && hooks.onData(null, 0, sel);
  });

  function setSaveStatus(s) {
    const text = STATUS_TEXT[s.kind] ? STATUS_TEXT[s.kind](s.time) : '';
    $('#save-chip-text').textContent = text;
    $('#save-chip').dataset.kind = s.kind;
    $('#save-status-long').textContent = s.kind === 'local'
      ? 'Бұлтқа қосылмады — деректер осы құрылғыда сақталады. Басқа құрылғыға көшіру үшін төмендегі көшіру түймесін қолдан.'
      : text + '. Деректер бұлтта жеке сақталады, бұл құрылғыда кэш бар.';
  }

  const msg = (t) => { $('#data-msg').textContent = t; };
  $('#export-btn').addEventListener('click', () => {
    const box = $('#data-box');
    const text = store.exportJSON();
    box.value = text;
    let p;
    try { p = navigator.clipboard.writeText(text); } catch (e) { p = Promise.reject(e); }
    Promise.resolve(p).then(
      () => msg('Көшірілді. Деректерді қауіпсіз жерге сақта.'),
      () => { box.focus(); box.select(); msg('Көшіру рұқсат етілмеді — мәтін таңдалды, Ctrl+C (⌘C) басып көшір.'); }
    );
  });
  $('#import-btn').addEventListener('click', () => {
    if (!$('#data-box').value.trim()) { msg('Алдымен JSON-ды жоғарыдағы өріске қой.'); $('#data-box').focus(); return; }
    $('#import-confirm').hidden = false;
    $('#import-yes').focus();
  });
  $('#import-no').addEventListener('click', () => { $('#import-confirm').hidden = true; });
  $('#import-yes').addEventListener('click', () => {
    const err = store.importJSON($('#data-box').value);
    $('#import-confirm').hidden = true;
    if (err) { msg(err); return; }
    rowsMonth = '';
    selectDate(sel);
    render();
    hooks.onData && hooks.onData(null, 0, sel);
    msg('Деректер жүктелді.');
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
      e.detail && e.detail.setRows && e.detail.setRows('#norms', rows);
    } catch (err) { /* экспорт міндетті емес */ }
  });

  // ---------- public ----------
  function render() {
    renderHero();
    renderToday();
    renderMonth();
    renderTree();
    renderStats();
    renderMemo();
    renderSettings();
  }

  function setActiveNav(id) {
    $$('#topbar nav a').forEach((a) => {
      if (a.dataset.sec === id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  }

  const r0 = range();
  sel = D.clampKey(todayKey(), r0.start, r0.end);
  monthTab = L.currentMonth(todayKey(), months()).id;

  return {
    render,
    renderAll: render,
    setSaveStatus,
    setLabelPositions,
    hideLabels,
    setActiveNav,
    clearFocus,
    selectDate,
    snapshot: () => ({ selectedDate: sel, monthTab }),
    restore(s) {
      if (!s) return;
      if (s.monthTab && ['rajab', 'shaban', 'ramadan'].includes(s.monthTab)) monthTab = s.monthTab;
      if (s.selectedDate && D.isKey(s.selectedDate)) sel = s.selectedDate;
      const r = range();
      sel = D.clampKey(sel, r.start, r.end);
    },
    get selected() { return sel; },
    showToast,
  };
}
