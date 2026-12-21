// Точка входа: сцена 1920×1080, клавиши, «№»-переход, заметки, режим записи ?capture=1.
import CONTENT from '__DECK__';
import FIGS from '../content/figures.json';
import { Deck } from './deck.js';
import { esc } from './util.js';

const CAP = /[?&]capture=1/.test(location.search);
const $ = (s) => document.querySelector(s);
document.title = CONTENT.tag + ' — ' + CONTENT.title;
if (CAP) document.documentElement.classList.add('cap');
const errors = []; window.addEventListener('error', (e) => errors.push(String(e.message)));

// ── сцена ──
const stage = $('#stage'), canvas = $('#world'), hud = $('#hud');
const ctx = canvas.getContext('2d');
let dpr = 1;
function fit() {
  const W = innerWidth, H = innerHeight; const k = Math.min(W / 1920, H / 1080);
  stage.style.transform = `translate(${(W - 1920 * k) / 2}px, ${(H - 1080 * k) / 2}px) scale(${k})`;
  dpr = Math.min(2, (window.devicePixelRatio || 1) * k * 1.0001); dpr = CAP ? 1 : Math.max(1, dpr);
  canvas.width = Math.round(1920 * dpr); canvas.height = Math.round(1080 * dpr);
}
addEventListener('resize', fit); fit();

// ── хром: раздел, прогресс, счётчик ──
const chrome = $('#chrome');
chrome.innerHTML = `<div class="top"><div class="tag">${esc(CONTENT.tag)}</div><div class="sec"></div><div class="prog"></div><div class="cnt"></div></div>
<button class="no" title="Перейти к слайду (G)">№</button>`;
const secEl = chrome.querySelector('.sec'), cntEl = chrome.querySelector('.cnt'), progEl = chrome.querySelector('.prog');
progEl.innerHTML = Object.values(CONTENT.chapters).map((c, i) => `<i title="${esc(c.name.ru)}"></i>`).join('');

const deck = new Deck(CONTENT, FIGS, { hud }, {
  capture: CAP,
  onChange: (d) => {
    const S = d.cur; secEl.textContent = S.section(); cntEl.textContent = (d.i + 1) + ' / ' + d.N;
    [...progEl.children].forEach((m, i) => { m.className = S.chNo === i + 1 ? 'on' : S.chNo > i + 1 || S.def.kind === 'finale' || S.def.kind === 'summary' ? 'done' : ''; });
    notes.update(); try { history.replaceState(null, '', '#' + (d.i + 1)); } catch (e) {}
  },
});

// ── заметки учителя (N) ──
const notesEl = $('#notes');
const notes = {
  open: false,
  update() {
    if (!this.open) return; const S = deck.cur;
    notesEl.innerHTML = `<div class="nh"><b>${deck.i + 1}. ${esc(S.title())}</b><span>шаг ${S.step + 1} из ${S.steps}</span></div><p>${esc(S.notes || '')}</p>`;
  },
  toggle() { this.open = !this.open; notesEl.classList.toggle('open', this.open); this.update(); },
};

// ── переход «№» ──
const gotoEl = $('#goto');
const examples = {}; deck.slides.forEach((s, i) => { if (s.def.kind === 'example') examples[s.def.num] = i; });
const chapterOf = (num) => { for (const [k, c] of Object.entries(CONTENT.chapters)) if (c.file.includes(num)) return deck.slides.findIndex((s) => s.def.kind === 'chapter' && s.def.ch === k); return -1; };
gotoEl.innerHTML = `<div class="gc"><label>Номер слайда (1–${deck.N}) или задачи из файла</label><input inputmode="numeric" maxlength="3"><div class="gp"></div>
<div class="gb"><button data-a="s">К слайду <kbd>Enter</kbd></button><button data-a="p">К задаче № <kbd>Shift+Enter</kbd></button></div><div class="ge"></div></div>`;
const gIn = gotoEl.querySelector('input'), gErr = gotoEl.querySelector('.ge'), gPrev = gotoEl.querySelector('.gp');
const goto = {
  open: false,
  show(prefill = '') { this.open = true; gotoEl.classList.add('open'); gIn.value = prefill; gErr.textContent = ''; this.preview(); setTimeout(() => gIn.focus(), 0); },
  hide() { this.open = false; gotoEl.classList.remove('open'); gIn.blur(); },
  preview() { const n = parseInt(gIn.value, 10); const s = deck.slides[n - 1]; gPrev.textContent = s ? `Слайд ${n}: ${s.title()}` : ''; },
  doSlide() { const n = parseInt(gIn.value, 10); if (!(n >= 1 && n <= deck.N)) return this.err(`Нет такого слайда (1–${deck.N})`); this.hide(); deck.go(n - 1, 0); },
  doProblem() {
    const n = parseInt(gIn.value, 10); if (!(n >= 1 && n <= 20)) return this.err('В файле задачи №1–20');
    this.hide();
    if (examples[n] != null) deck.go(examples[n], 0); else { const c = chapterOf(n); deck.go(c, 0); toast(`№${n} — самостоятельно, из файла`); }
  },
  err(m) { gErr.textContent = m; gotoEl.querySelector('.gc').classList.remove('shake'); void gotoEl.offsetWidth; gotoEl.querySelector('.gc').classList.add('shake'); },
};
gIn.addEventListener('input', () => goto.preview());
gIn.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); e.shiftKey ? goto.doProblem() : goto.doSlide(); } else if (e.key === 'Escape') goto.hide(); });
gotoEl.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (e.target === gotoEl) goto.hide(); });
gotoEl.querySelectorAll('button').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); b.dataset.a === 's' ? goto.doSlide() : goto.doProblem(); }));
chrome.querySelector('.no').addEventListener('pointerdown', (e) => { e.stopPropagation(); goto.open ? goto.hide() : goto.show(); });
const toastEl = $('#toast'); let toastT = 0;
function toast(m) { toastEl.textContent = m; toastEl.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => toastEl.classList.remove('on'), 2600); }

// ── клавиши и щелчки ──
addEventListener('keydown', (e) => {
  if (goto.open || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key;
  if (k === 'ArrowRight' || k === ' ' || k === 'Enter' || k === 'PageDown') { e.preventDefault(); deck.next(); }
  else if (k === 'ArrowLeft' || k === 'PageUp' || k === 'Backspace') { e.preventDefault(); deck.back(); }
  else if (k === 'Home') deck.go(0, 0); else if (k === 'End') deck.go(deck.N - 1, 0);
  else if (k === 'f' || k === 'F' || k === 'а' || k === 'А') { const d = document; try { (d.fullscreenElement ? d.exitFullscreen() : d.documentElement.requestFullscreen()).catch(() => {}); } catch (er) {} }
  else if (k === 'n' || k === 'N' || k === 'т' || k === 'Т') notes.toggle();
  else if (k === 'r' || k === 'R' || k === 'к' || k === 'К') deck.replay();
  else if (k === 'g' || k === 'G' || k === 'п' || k === 'П') { e.preventDefault(); goto.show(); }
  else if (/^[0-9]$/.test(k)) { e.preventDefault(); goto.show(k); }
});
stage.addEventListener('pointerdown', (e) => { if (goto.open) return; if (e.button === 2) { deck.back(); return; } deck.next(); });
addEventListener('contextmenu', (e) => e.preventDefault());

// ── запуск ──
async function boot() {
  try { await Promise.all(['400 40px Inter', '500 40px Inter', '600 40px Inter', '700 40px Inter', '600 80px "Inter Display"', '700 80px "Inter Display"'].map((f) => document.fonts.load(f))); } catch (e) {}
  await document.fonts.ready;
  deck.buildDom(); deck.layoutDom();
  const h = parseInt((location.hash || '').slice(1), 10);
  deck.start(h >= 1 && h <= deck.N ? h - 1 : 0, 0);
  document.documentElement.classList.add('ready');
  if (!CAP) {
    let last = performance.now();
    const loop = (now) => { const dt = Math.min(0.1, (now - last) / 1000); last = now; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); deck.frame(ctx, dt); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  } else {
    ctx.setTransform(1, 0, 0, 1, 0, 0); deck.frame(ctx, 0);
  }
  window.DECK = {
    count: deck.N,
    go(n, k = 0) { deck.go(n - 1, k, { instant: true }); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); deck.frame(ctx, 0); },
    advance(sec) { const n = Math.max(1, Math.round(sec * 30)); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); for (let i = 0; i < n; i++) deck.frame(ctx, 1 / 30); },
    next() { deck.next(); },
    back() { deck.back(); },
    goAnimated(n, k = 0) { deck.go(n - 1, k, { instant: false }); },
    state() { return { ...deck.state(), errors }; },
    info(n) { const s = deck.slides[n - 1]; return { kind: s.def.kind, steps: s.steps, title: s.title(), num: s.def.num || null }; },
    layout() {
      const S = deck.cur; const r = (q) => { const e = S.hud.querySelector(q); if (!e || e.offsetParent === null || getComputedStyle(e).visibility === 'hidden' || +getComputedStyle(e).opacity === 0) return null; const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height, fs: parseFloat(getComputedStyle(e.querySelector('.kl') || e).fontSize) }; };
      const out = {}; for (const q of ['.exh', '.rail', '.cond', '.dano', '.sol', '.opts', '.lines', '.rows', '.hlines', 'h1.ttl']) out[q] = r(q);
      if (S.place) { const c = deck.camAt(deck.now), b = S.place.bbox; out.fig = { x: (b.x - c.x) * c.s + 960, y: (b.y - c.y) * c.s + 540, w: b.w * c.s, h: b.h * c.s }; }
      out.text = S.hud.innerText; out.solFs = S.solFs || null; out.solOver = !!S.solOver; return out;
    },
  };
}
boot();
