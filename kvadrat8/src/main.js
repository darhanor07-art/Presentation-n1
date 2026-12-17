import * as THREE from 'three';
import { World } from './world.js';
import { Deck } from './deck.js';
import { SLIDES, TOTAL, OFFSET } from './slides/index.js';
import { preload } from './textures.js';
import { T } from './strings.js';
import { createGoto } from './ui/goto.js';
import { mountBagalau } from './bagalau/app.js';

const CAP = /[?&]capture=1/.test(location.search);
if (CAP) document.documentElement.classList.add('cap');
const errors = [];
window.addEventListener('error', (e) => errors.push(String(e.message)));
window.addEventListener('unhandledrejection', (e) => errors.push(String(e.reason)));

function mk(id, parent, tag = 'div') { const e = document.createElement(tag); if (id) e.id = id; parent.appendChild(e); return e; }

async function boot() {
  const app = mk('app', document.body);
  const wrap = mk('wrap', app), ui = mk('ui', wrap);
  const dom = { wrap, ui, labels: mk('labels', ui), hud: mk('hud', ui), cond: mk('cond', ui), th: mk('th', ui), bp: mk('bp', ui), scan: mk('scan', ui), fade: mk('fade', ui) };
  dom.cond.className = 'panel'; dom.th.className = 'panel';
  const loading = mk('loading', ui); loading.textContent = T.loading;
  ui.insertBefore(dom.fade, loading);

  const world = new World(wrap);
  wrap.insertBefore(world.renderer.domElement, ui);
  const snap = document.createElement('canvas'); snap.id = 'snap'; wrap.insertBefore(snap, ui); dom.snap = snap;
  function fit() {
    const W = innerWidth, H = innerHeight, s = Math.min(W / 1920, H / 1080);
    const w = Math.floor(1920 * s), h = Math.floor(1080 * s);
    wrap.style.left = Math.floor((W - w) / 2) + 'px'; wrap.style.top = Math.floor((H - h) / 2) + 'px';
    wrap.style.width = w + 'px'; wrap.style.height = h + 'px';
    ui.style.transform = 'scale(' + (w / 1920) + ')';
    world.resize(w, h);
  }
  fit(); addEventListener('resize', fit);

  try {
    await Promise.all([
      preload(),
      ...['400 40px Inter', '500 40px Inter', '600 40px Inter', '700 40px Inter', '800 40px Inter', '400 30px "JetBrains Mono"', '700 30px "JetBrains Mono"', '700 60px Oswald', '700 40px Caveat']
        .map((f) => document.fonts.load(f, 'Аа Ёё Әә Ғғ Ққ Ңң Өө Ұұ Үү Һһ Іі ⁴ ² ₁ ₂ ≥ ≠ − ± · √').catch(() => {})),
    ]);
  } catch (e) { /* без текстур/шрифтов работаем с запасными */ }

  const goto = createGoto(ui, { total: TOTAL, problems: 4, offset: OFFSET, titleOf: (n) => SLIDES[n - 1].title || (T.slideWord + ' ' + n), onGo: (n) => deck.go(n, 0) });
  dom.gt = goto.el;
  const deck = new Deck(world, dom, { capture: CAP, onSlide: (n, st) => { goto.setCount(n); try { history.replaceState(null, '', '#' + n); } catch (e) { location.hash = n; } } });

  const hashN = () => { const n = parseInt(location.hash.slice(1), 10); return n >= 1 && n <= TOTAL ? n : 0; };
  deck.go(hashN() || 1, 0, { instant: true });
  loading.remove();
  if (!CAP) setTimeout(() => deck.startIdle(), 600);

  // ───────── ввод ─────────
  function fullscreen() {
    try { const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
  }
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (window.__bgOpen || goto.isOpen()) return;
    const k = e.key; let used = true;
    if (k === 'ArrowRight' || k === ' ' || k === 'Enter' || k === 'PageDown') deck.next();
    else if (k === 'ArrowLeft' || k === 'PageUp' || k === 'Backspace') deck.back();
    else if (k === 'Home') deck.first();
    else if (k === 'End') deck.last();
    else if (k === 'f' || k === 'F') fullscreen();
    else if (k === 'b' || k === 'B') deck.toggleBp();
    else if (k === 'r' || k === 'R') deck.replay();
    else if (k === 'g' || k === 'G') goto.open('');
    else if (/^[0-9]$/.test(k)) goto.open(k);
    else used = false;
    if (used) e.preventDefault();
  });
  ui.addEventListener('click', (e) => {
    if (window.__bgOpen) return;
    if (goto.el.contains(e.target)) return;
    if (goto.isOpen()) { goto.close(); return; }
    deck.next();
  });
  addEventListener('hashchange', () => { const n = hashN(); if (n && n !== deck.n) deck.go(n, 0); });

  // ───────── бағалау тақтасы (оверлей) ─────────
  window.__bgOpen = false;
  document.addEventListener('kvadrat8:open-bagalau', () => {
    if (window.__bgOpen) return;
    const div = document.createElement('div'); div.id = 'bg-overlay'; div.style.cssText = 'position:fixed;inset:0;z-index:9999';
    document.body.appendChild(div); window.__bgOpen = true;
    let inst = null, closed = false;
    const close = () => { if (closed) return; closed = true; try { if (inst) inst.destroy(); } catch (e) { /* ignore */ } div.remove(); window.__bgOpen = false; };
    inst = mountBagalau(div, { tex: window.__TEX || {}, standalone: false, onClose: close });
    window.__bgClose = close;
  });

  // ───────── режим проверки ─────────
  if (CAP) {
    window.PERIM = {
      count: TOTAL,
      go(slide, step = 0) { deck.go(slide, step); return deck.state(); },
      seek(p) { deck.seek(p); return deck.state(); },
      advance(sec) { const n = Math.round(sec * 30); for (let i = 0; i < n; i++) deck.advance(1 / 30); deck._frame(); return deck.state(); },
      next() { deck.next(); for (let i = 0; i < 60; i++) deck.advance(1 / 30); deck._frame(); return deck.state(); },
      toggleBp() { deck.toggleBp(); for (let i = 0; i < 40; i++) deck.advance(1 / 30); deck._frame(); return deck.state(); },
      state() { const s = deck.state(); s.errors = s.errors.concat(errors); return s; },
      slideInfo(n) { const d = SLIDES[n - 1]; return { kind: d.kind, steps: deck.maxStep(d), title: d.title || '' }; },
      sideIds() { const S = deck.S; return S ? S.sides.ids.slice() : []; },
    };
  } else {
    const timer = new THREE.Timer(); timer.connect(document);
    world.renderer.setAnimationLoop(() => { timer.update(); if (window.__bgOpen) return; deck.tick(Math.min(timer.getDelta(), 0.05)); });
  }
  window.__deck = deck;
}
boot().catch((e) => { console.error(e); errors.push(String(e && e.stack || e)); });
