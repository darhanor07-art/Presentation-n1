// Іске қосу: store -> logic -> ui -> (3D сахна, қосымша).
import { createStore } from './store.js';
import { createUI } from './ui.js';
import * as L from './logic.js';
import * as D from './dates.js';

let ui = null;
let store = null;
let scene = null;
let sections = [];
let labelsOn = false;
let activeId = '';
let ticking = false;

function applyScene() {
  if (!scene) return;
  try {
    const state = store.state;
    scene.setGrowth(L.growthMap(state));
    scene.setHealth(L.healthMap(state, D.todayKey()));
    scene.setMoonDay(L.moonDay(D.todayKey(), L.getMonths(state.settings)));
  } catch (e) { console.warn('scene update', e && e.message); }
}

/** Бөлімдердің ортасы бойынша камера параметрі s (0..1) мен белсенді бөлім. */
function computeScroll() {
  ticking = false;
  if (!sections.length) return;
  const vh = window.innerHeight;
  // Тиімді көрініс — жоғарғы панельдің астындағы аймақ.
  const bar = document.getElementById('topbar');
  const hb = bar ? Math.max(0, Math.min(vh / 3, bar.getBoundingClientRect().bottom)) : 0;
  const vc = (hb + vh) / 2;
  // Ұзын бөлімде камера бөлім басталған сәттен соңына дейін өз кадрында тұрады (a0..a1),
  // ал бөлімдер арасында келесі кадрға біртіндеп ауысады.
  const pts = sections.map((el) => {
    const r = el.getBoundingClientRect();
    const half = Math.min(r.height, vh - hb) / 2;
    return { id: el.id, a0: r.top + half, a1: r.bottom - half, cam: Number(el.dataset.cam) || 0, top: r.top, bottom: r.bottom };
  });
  const last = pts[pts.length - 1];
  let s = pts[0].cam;
  if (vc >= last.a0) s = last.cam;
  else if (vc > pts[0].a0) {
    for (let i = 0; i < pts.length - 1; i++) {
      const p = pts[i], q = pts[i + 1];
      if (vc >= p.a0 && vc <= p.a1) { s = p.cam; break; }
      if (vc > p.a1 && vc < q.a0) {
        const span = q.a0 - p.a1 || 1;
        s = p.cam + ((vc - p.a1) / span) * (q.cam - p.cam);
        break;
      }
    }
  }
  if (scene) { try { scene.setScroll(Math.max(0, Math.min(1, s))); } catch (e) { /* */ } }

  // белсенді бөлім: көрінетін аймақтың жоғарғы 40% сызығын қамтитын
  const line = window.innerHeight * 0.4;
  let cur = pts[0].id;
  for (const p of pts) if (p.top <= line) cur = p.id;
  if (cur !== activeId) {
    activeId = cur;
    ui.setActiveNav(cur === 'baptau' ? 'memo' : cur);
    const wantLabels = cur === 'tree';
    if (wantLabels !== labelsOn) setLabels(wantLabels);
    if (!wantLabels) ui.clearFocus();
  }
}

/** CSS px covered on the left by the content column (desktop only) -> scene centres the palm in the free area. */
function updateFrame() {
  if (!scene || !scene.setFrame) return;
  let left = 0;
  if (window.innerWidth >= 1000) {
    const sec = document.querySelector('main > section');
    if (sec) left = Math.round(sec.getBoundingClientRect().right + 16);
  }
  try { scene.setFrame(left); } catch (e) { /* */ }
}

function setLabels(on) {
  labelsOn = on;
  if (scene && scene.setLabels) {
    try { scene.setLabels(on, on ? (map) => ui.setLabelPositions(map) : null); } catch (e) { /* */ }
  }
  if (!on) ui.hideLabels();
}

function onScroll() {
  if (!ticking) { ticking = true; requestAnimationFrame(computeScroll); }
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
    applyScene();
    updateFrame();
    computeScroll();
    if (labelsOn) setLabels(true);
    document.documentElement.classList.add('scene-on');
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
        applyScene();
        if (scene && normId && delta > 0) { try { scene.pulse(normId); } catch (e) { /* */ } }
      },
      onFocusPart(id) { if (scene && scene.focus) { try { scene.focus(id); } catch (e) { /* */ } } },
    },
  });
  ui.restore(hot);
  store.init();
  ui.render();
  window.claude?.hot?.snapshot?.(() => ui.snapshot());

  sections = [...document.querySelectorAll('main > section[data-cam]')];
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  window.addEventListener('resize', updateFrame);
  computeScroll();
  document.documentElement.dataset.ready = '1';
  loadScene();
}

if (window.claude?.hot?.ready) window.claude.hot.ready(start);
else start(window.claude?.hot?.data ?? {});
