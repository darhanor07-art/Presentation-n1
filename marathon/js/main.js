// Іске қосу: store -> logic -> ui -> (3D сахна, қосымша). 3D тек #month көрінгенде жұмыс істейді.
import { createStore } from './store.js';
import { createUI } from './ui.js';
import * as L from './logic.js';
import * as D from './dates.js';

let ui = null;
let store = null;
let scene = null;
let monthVisible = false;
const pendingPulse = new Set();

/** Сахнаны таңдалған ай күйіне келтіру (уақыт саяхаты: кейінгі айлар 0). */
function applyScene() {
  if (!scene) return;
  try {
    const state = store.state;
    const idx = ui.monthIndex;
    const ms = L.getMonths(state.settings);
    const today = D.todayKey();
    const m = ms[idx];
    scene.setGrowth(L.growthMap(state, idx));
    scene.setHealth(L.healthMap(state, today, idx));
    scene.setMoonDay(L.moonDay(D.clampKey(today, m.start, m.end), ms));
  } catch (e) { console.warn('scene update', e && e.message); }
}

function syncActive() {
  if (!scene || !scene.setActive) return;
  try { scene.setActive(monthVisible && !document.hidden); } catch (e) { /* */ }
}

/** #month көрінгенде: күйді жаңарту және күні бұрын жазылған өзгерістер үшін пульс. */
function flushPulses() {
  if (!scene || !monthVisible || !pendingPulse.size) return;
  const ids = [...pendingPulse].slice(0, 5);
  pendingPulse.clear();
  ids.forEach((id, i) => setTimeout(() => { try { scene.pulse(id); } catch (e) { /* */ } }, 350 + i * 260));
}

function observeMonth() {
  const month = document.getElementById('month');
  const pager = document.getElementById('pager');
  if (typeof IntersectionObserver === 'undefined') { monthVisible = true; return; }
  const io = new IntersectionObserver((entries) => {
    for (const en of entries) {
      const vis = en.isIntersecting && en.intersectionRatio >= 0.1;
      if (vis === monthVisible) continue;
      monthVisible = vis;
      if (vis) applyScene();
      syncActive();
      if (vis) flushPulses();
    }
  }, { root: pager, threshold: [0, 0.1, 0.5, 1] });
  io.observe(month);
}

async function loadScene() {
  const chip = document.getElementById('scene-chip');
  const canvas = document.getElementById('scene');
  let mod;
  try {
    mod = await import('./scene/scene.js');
  } catch (e) {
    return; // 3D модулі жоқ — UI жұмыс істей береді
  }
  try {
    chip.hidden = false;
    chip.textContent = '3D · 0%';
    scene = await mod.createScene(canvas, {
      quality: 'auto',
      onProgress(bytes, total) {
        if (total > 0) chip.textContent = '3D · ' + Math.min(100, Math.round((bytes / total) * 100)) + '%';
        else chip.textContent = '3D · ' + (bytes / 1048576).toFixed(1) + ' МБ';
      },
    });
    if (scene.bindGestures) { try { scene.bindGestures(canvas, (d) => { if (d && d.focus === null && ui) ui.clearFocus(); }); } catch (e) { console.warn('gestures', e && e.message); } }
    applyScene();
    syncActive();
    document.documentElement.classList.add('scene-on');
    flushPulses();
  } catch (e) {
    scene = null;
    console.warn('3D іске қосылмады:', e && e.message);
  } finally {
    chip.hidden = true;
  }
}

function start(hot) {
  store = createStore({
    onChange() { if (ui) { ui.render(); applyScene(); } },
    onStatus(s) { if (ui) ui.setSaveStatus(s); },
  });
  ui = createUI({
    store,
    hooks: {
      onData(normId, delta) {
        if (monthVisible) applyScene();
        if (normId && delta > 0) {
          if (scene && monthVisible) { try { scene.pulse(normId); } catch (e) { /* */ } } else pendingPulse.add(normId);
        }
      },
      onMonth() { applyScene(); },
      onFocusPart(id) { if (scene && scene.focus) { try { scene.focus(id); } catch (e) { /* */ } } },
    },
  });
  ui.restore(hot);
  store.init();
  ui.render();
  if (hot && hot.screen === 1) ui.goto(1, true);
  window.claude?.hot?.snapshot?.(() => ui.snapshot());
  observeMonth();
  document.addEventListener('visibilitychange', syncActive);
  document.documentElement.dataset.ready = '1';
  // #day көрсетілгеннен кейін 3D алдын ала жүктеледі (бірінші сырғытуға дайын болу үшін)
  const kick = () => loadScene();
  if (typeof requestIdleCallback === 'function') requestIdleCallback(kick, { timeout: 1200 }); else setTimeout(kick, 300);
}

if (window.claude?.hot?.ready) window.claude.hot.ready(start);
else start(window.claude?.hot?.data ?? {});
