import * as THREE from 'three';
import { PALETTE, SECTIONS } from './data/problems.js';
import { SLIDES, TOTAL } from './slides/index.js';
import { KText } from './text.js';
import { Labels } from './labels.js';
import { Sides } from './sides.js';
import { Blueprint, buildPanel, sectionIcon } from './blueprint.js';
import { CameraRig, easeIO, FREE } from './camera.js';
import { makeSky } from './world.js';
import { tex } from './textures.js';
import * as kit from './kit/index.js';
import { setCurrent, V } from './kit/core.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const T0 = 0.7;

export class Deck {
  constructor(world, dom, opts = {}) {
    this.world = world; this.dom = dom; this.capture = !!opts.capture;
    this.S = null; this.tr = null; this.fadeV = 1; this.n = 0; this.step = 0;
    this.rig = new CameraRig(world.camera);
    this.labels = new Labels(dom.labels);
    this.errors = [];
    this.onSlide = opts.onSlide || (() => {});
    world.onResize.push((w, h) => { if (this.S) { this.S.sides.resize(w, h, world.ui); this.S.bpObj.resize(w, h); } });
  }

  // ───────────── навигация ─────────────
  go(n, step = 0, o = {}) {
    n = clamp(Math.round(n), 1, TOTAL);
    if (o.instant || this.capture || !this.S) { this._swap(n, step); this.fadeV = 0; return; }
    if (this.tr) { this.tr.n = n; this.tr.step = step; if (this.tr.phase === 'in') { this.tr.phase = 'out'; this.tr.t = this.fadeV * 0.45; } return; }
    this.tr = { phase: 'out', t: this.fadeV * 0.45, n, step };
  }
  goProblem(k) { this.go(k + 7, 0); }
  maxStep(def) { return def.kind === 'problem' ? 2 : (def.lines ? def.lines.length : 0); }
  _tr() { if (this.tr && this.tr.phase === 'in') { this.tr = null; this.fadeV = 0; } return !!this.tr; }
  next() {
    const S = this.S; if (!S || this._tr()) return;
    if (S.def.kind === 'problem') {
      if (this.step === 0 && !S.condDone) { this._finishCond(); return; }
      if (this.step < 2) this._setStep(this.step + 1, false);
      else if (this.n < TOTAL) this.go(this.n + 1, 0);
    } else if (this.step < this.maxStep(S.def)) this._theoryStep(this.step + 1);
    else if (this.n < TOTAL) this.go(this.n + 1, 0);
  }
  back() {
    const S = this.S; if (!S || this._tr()) return;
    if (S.def.kind === 'problem') {
      if (this.step > 0) this._setStep(this.step - 1, true);
      else if (this.n > 1) { const pd = SLIDES[this.n - 2]; this.go(this.n - 1, this.maxStep(pd), { instant: false }); }
    } else if (this.step > 0) this._swap(this.n, this.step - 1);
    else if (this.n > 1) { const pd = SLIDES[this.n - 2]; this.go(this.n - 1, this.maxStep(pd)); }
  }
  first() { this.go(1, 0); }
  last() { const d = SLIDES[TOTAL - 1]; this.go(TOTAL, this.maxStep(d)); }
  toggleBp() {
    const S = this.S; if (!S || S.def.kind !== 'problem' || this._tr()) return;
    if (this.step === 0) { this._finishCond(); this._setStep(1, false); } else this._setStep(0, false);
  }
  replay() { if (this.S && !this.tr) this._swap(this.n, 0); }

  _setStep(st, instant) {
    const S = this.S; this.step = st;
    if (st >= 1) { this._finishCond(); S.bpObj.build(); }
    S.bpTarget = st >= 1 ? 1 : 0;
    S.hintTarget = st >= 2 ? 1 : 0;
    if (instant || this.capture) { S.bpP = S.bpTarget; S.hintP = S.hintTarget; }
    if (st < 2 && instant) S.hintP = 0;
    if (st === 0 && instant) S.bpP = 0;
    this.onSlide(this.n, this.step);
  }
  _theoryStep(st) {
    const S = this.S; this.step = st;
    this._startLine(st - 1, false);
    if (S.stepFns) S.stepFns.forEach((f) => f(st, false));
    this.onSlide(this.n, this.step);
  }

  // ───────────── сессия слайда ─────────────
  _dispose() {
    const S = this.S; if (!S) return;
    S.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach((x) => x.dispose && x.dispose());
      if (o.isInstancedMesh) o.dispose();
    });
    S.sides.mats.forEach((m) => m.dispose());
    S.owned.forEach((x) => x.dispose && x.dispose());
    this.labels.clear();
    this.dom.hud.innerHTML = '';
    this.dom.cond.innerHTML = ''; this.dom.th.innerHTML = '';
    this.S = null; this.rig.free = null; this.rig.cfg = null;
  }

  _swap(n, step) {
    this._dispose();
    const def = SLIDES[n - 1];
    const S = this.S = {
      n, def, scene: new THREE.Scene(), t: 0, step: 0, bpP: 0, bpTarget: 0, hintP: 0, hintTarget: 0,
      handlers: {}, evT: {}, updates: [], owned: [], stepFns: [], lines: [], condDone: false, endT: 0,
      problem: def.problem || { sides: def.sides || {}, on: {} }, kt: null,
    };
    this.n = n; this.step = 0;
    const world = this.world;
    // ctx
    const ctx = this._makeCtx(S);
    S.ctx = ctx;
    S.sides = new Sides(ctx); ctx.sides = S.sides; S.sides.resize(world.w, world.h, world.ui);
    S.bpObj = new Blueprint(ctx);
    setCurrent(ctx);
    S.scene.add(ctx.root);
    try { def.build(ctx); } catch (e) { console.error('build slide ' + n, e); this.errors.push(String(e && e.stack || e)); }
    this._finalizeScene(S);
    this._buildDom(S);
    const ntheory = def.kind === 'theory';
    if (def.bpStyle) { S.bpObj.build(); S.bpP = S.bpTarget = 1; }
    if (this.capture) this.fadeV = 0;
    // восстановить состояние
    if (def.kind === 'problem') {
      if (step >= 1) { this._setStep(step, true); }
    } else if (step > 0) {
      for (let i = 0; i < step; i++) this._startLine(i, true);
      this.step = step;
      S.stepFns.forEach((f) => { for (let i = 1; i <= step; i++) f(i, true); });
      this._simulate(2.0);
    }
    this.onSlide(this.n, this.step);
    this._frame();
  }

  _finalizeScene(S) {
    const ctx = S.ctx, f = ctx.f, size = f.size, c = f.center, scene = S.scene;
    const env = Object.assign({
      sky: ['#5d9be0', '#cfe3f2', '#6d7a66'], fog: [size * 9, size * 48], sun: new THREE.Vector3(-0.55, 0.78, 0.5),
      sunColor: '#fff0d8', sunI: 2.6, hemiI: 0.9, envI: 0.5, ground: null, extent: size * 2.3, exposure: 1,
    }, ctx._env || {});
    S.env = env;
    const sunDir = env.sun.clone().normalize();
    S.sky = makeSky(env.sky[0], env.sky[1], env.sky[2], sunDir, env.sunColor);
    scene.add(S.sky);
    if (env.fog) scene.fog = new THREE.Fog(new THREE.Color(env.sky[1]), env.fog[0], env.fog[1]);
    const es = env.envSky || env.sky;
    scene.environment = this.world.env(es[0], es[1], es[2], !!env.envLights);
    scene.environmentIntensity = env.envI;
    const hemi = new THREE.HemisphereLight(new THREE.Color(env.sky[0]).lerp(new THREE.Color('#ffffff'), 0.5), new THREE.Color(env.sky[2]), env.hemiI);
    hemi.userData.bp = 'hide';
    const sun = new THREE.DirectionalLight(env.sunColor, env.sunI);
    sun.position.copy(c).addScaledVector(sunDir, size * 20);
    sun.target.position.copy(c);
    sun.castShadow = true;
    const sc = sun.shadow.camera, e = env.extent;
    sc.left = -e; sc.right = e; sc.top = e; sc.bottom = -e; sc.near = size * 2; sc.far = size * 45;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = size * 0.004;
    scene.add(hemi, sun, sun.target);
    S.sun = sun;
    this.world.renderer.toneMappingExposure = env.exposure;
    // камера
    if (S.def.kind === 'problem' || !ctx._free) this.rig.setup(() => ctx.f, ctx.plane_ === 'H' ? 'H' : { normal: ctx.planeN, up: ctx.planeUp }, ctx._view);
    this.rig.free = ctx._free || null;
    if (ctx._free) { this.world.camera.near = size * 0.05; this.world.camera.far = size * 140; }
    if (S.def.kind === 'problem') this.rig.free = null;
  }

  _makeCtx(S) {
    const deck = this;
    const ctx = {
      THREE, kit, root: new THREE.Group(), scene: S.scene, problem: S.problem, scale: 1, labels: this.labels,
      f: { center: new THREE.Vector3(), size: 10 }, plane_: 'H',
      planeN: new THREE.Vector3(0, 1, 0), planeUp: new THREE.Vector3(0, 0, -1),
      _view: {}, _env: {}, _free: null, def: S.def,
      tex, V,
      focus(center, size, o = {}) {
        const c = Array.isArray(center) ? new THREE.Vector3(...center) : center.clone();
        ctx.f = Object.assign({ center: c, size }, o);
        return ctx;
      },
      plane(p) {
        if (p === 'H') { ctx.plane_ = 'H'; ctx.planeN.set(0, 1, 0); ctx.planeUp.set(0, 0, -1); }
        else { ctx.plane_ = 'V'; ctx.planeN.copy(p.normal).normalize(); ctx.planeUp.copy(p.up || new THREE.Vector3(0, 1, 0)).normalize(); }
        return ctx;
      },
      planeBasis() { return { n: ctx.planeN, up: ctx.planeUp }; },
      view(v) { Object.assign(ctx._view, v); return ctx; },
      env(o) { Object.assign(ctx._env, o); return ctx; },
      side(id, paths, o) { return S.sides.register(id, paths, o); },
      reveal(id) { S.sides.reveal(id, S.t); },
      on(ev, fn) { (S.handlers[ev] = S.handlers[ev] || []).push(fn); return ctx; },
      fire(ev) { deck._fire(S, ev); },
      since(ev) { return ev in S.evT ? S.t - S.evT[ev] : -1; },
      update(fn) { S.updates.push(fn); return ctx; },
      label(text, o = {}) { return deck.labels.create(Object.assign({ text }, o, { anchor: o.anchor || new THREE.Vector3() })); },
      track(x) { S.owned.push(x); return x; },
      onStep(fn) { S.stepFns.push(fn); },
      camera(fn) { ctx._free = fn; },
      get t() { return S.t; },
      hud: this.dom.hud,
      uiScale: () => deck.world.ui,
      world: this.world,
    };
    return ctx;
  }

  _fire(S, ev) {
    if (!(ev in S.evT)) S.evT[ev] = S.t;
    (S.handlers[ev] || []).forEach((fn) => { try { fn(S.t); } catch (e) { console.error('event ' + ev, e); this.errors.push(String(e && e.stack || e)); } });
    const on = S.problem && S.problem.on && S.problem.on[ev];
    if (on) on.forEach((id) => S.sides.reveal(id, S.t));
  }

  _onToken(S, tok) {
    if (tok.kind === 'side' || tok.kind === 'q') S.sides.reveal(tok.id, S.t);
    if (tok.ev) this._fire(S, tok.ev);
  }

  // ───────────── DOM слайда ─────────────
  _buildDom(S) {
    const d = this.dom, def = S.def;
    d.cond.style.opacity = '0'; d.th.style.opacity = '0'; d.bp.style.opacity = '0';
    d.th.className = 'panel'; d.cond.style.display = d.th.style.display = 'none';
    d.bp.innerHTML = '';
    if (def.kind === 'problem') {
      const p = S.problem, sec = SECTIONS[p.fig];
      d.cond.style.display = ''; d.cond.style.height = ''; d.cond.style.overflow = '';
      d.cond.innerHTML = `<div class="p-head"><span class="p-num">ЗАДАЧА ${def.k}</span><span class="chip">${sectionIcon(p.fig)}${sec.name}</span></div><div class="p-title">${p.title}</div><div class="txt"></div>`;
      const txt = d.cond.querySelector('.txt');
      const caret = document.createElement('div'); caret.className = 'caret';
      const kt = new KText(txt, p.text, {
        dir: def.k % 2 ? 'up' : 'left',
        colorOf: (id) => { const s = p.sides[id]; return s ? PALETTE[s.color] : '#FFB020'; },
        onToken: (tok) => this._onToken(S, tok),
      });
      txt.appendChild(caret); kt.caret = caret;
      // автоуменьшение
      for (const fs of [46, 44, 42, 40]) {
        txt.style.fontSize = fs + 'px';
        if (d.cond.scrollHeight <= 860) break;
      }
      kt.layout();
      S.kt = kt; S.txtEl = txt; S.panelFull = d.cond.offsetHeight; S.panelH = txt.offsetTop + 38;
      d.cond.style.overflow = 'hidden'; d.cond.style.height = S.panelH + 'px';
      d.bp.innerHTML = buildPanel(p, def.k);
      S.hintEl = d.bp.querySelector('.hint');
      this.rig.t0 = T0; this.rig.dur = Math.max(4.5, kt.writeEnd + 0.4);
      S.endT = T0 + Math.max(this.rig.dur, kt.end);
    } else {
      d.th.style.display = '';
      if (def.bpStyle) d.th.classList.add('bpst');
      if (def.lines) {
        let h = '';
        if (def.kicker) h += `<div class="th-k">${def.kicker}</div>`;
        h += `<h2>${def.title}</h2>`;
        def.lines.forEach((ln, i) => { h += `<div class="ln${ln.big ? ' big' : ''}" id="ln${i}"><div class="txt"></div></div>`; });
        d.th.innerHTML = h;
        S.lines = def.lines.map((ln, i) => {
          const el = d.th.querySelector('#ln' + i + ' .txt');
          const kt = new KText(el, (ln.num ? `{f:${i + 1}.} ` : '') + ln.t, { dir: 'up', colorOf: () => '#FFB020', onToken: () => {} });
          el.style.opacity = '0';
          return { kt, el, t0: null, parent: el.parentElement };
        });
        S.lines.forEach((L) => { L.parent.style.visibility = 'hidden'; });
        for (const fs of [46, 44, 42, 40, 38, 36]) { d.th.style.setProperty('--fs', fs + 'px'); if (d.th.scrollHeight <= 860) break; }
        S.lines.forEach((L) => L.kt.layout());
      } else d.th.style.display = 'none';
    }
  }

  _startLine(i, instant) {
    const S = this.S, L = S.lines[i]; if (!L) return;
    L.parent.style.visibility = 'visible'; L.el.style.opacity = '1';
    L.t0 = instant ? -100 : S.t;
    if (instant) L.kt.update(200);
  }

  // ───────────── время ─────────────
  _finishCond() {
    const S = this.S; if (!S || S.condDone) return;
    let g = 0;
    while (S.t < S.endT && g++ < 2000) this._advance1(1 / 30);
    S.condDone = true;
  }
  _simulate(sec) { const n = Math.round(sec * 30); for (let i = 0; i < n; i++) this._advance1(1 / 30); }

  _advance1(dt) {
    const S = this.S; if (!S) return;
    S.t += dt;
    if (S.def.kind === 'problem') {
      S.kt.update(S.t - T0);
      if (S.t >= S.endT) S.condDone = true;
      const tgt = S.condDone ? S.panelFull : Math.min(S.panelFull, S.txtEl.offsetTop + S.kt.revealY + 44);
      S.panelH += (tgt - S.panelH) * Math.min(1, dt * 9);
      if (S.condDone || S.panelH > S.panelFull - 0.5) { S.panelH = S.panelFull; this.dom.cond.style.height = ''; this.dom.cond.style.overflow = ''; }
      else this.dom.cond.style.height = S.panelH.toFixed(1) + 'px';
    } else {
      for (const L of S.lines) if (L.t0 !== null) L.kt.update(S.t - L.t0);
    }
    S.sides.update(S.t);
    for (const u of S.updates) u(dt, S.t);
  }

  advance(dt) {
    // переход слайдов
    if (this.tr) {
      const tr = this.tr; tr.t += dt;
      if (tr.phase === 'out') {
        this.fadeV = clamp(tr.t / 0.45);
        if (tr.t >= 0.45) { this._swap(tr.n, tr.step); tr.phase = 'in'; tr.t = 0; this.fadeV = 1; }
      } else {
        this.fadeV = 1 - clamp(tr.t / 0.45);
        if (tr.t >= 0.45) { this.tr = null; this.fadeV = 0; }
      }
    }
    const S = this.S; if (!S) return;
    this._advance1(dt);
    const sp = 1 / 1.1;
    if (S.bpP < S.bpTarget) S.bpP = Math.min(S.bpTarget, S.bpP + dt * sp);
    else if (S.bpP > S.bpTarget) S.bpP = Math.max(S.bpTarget, S.bpP - dt * sp);
    if (S.hintP < S.hintTarget) S.hintP = Math.min(S.hintTarget, S.hintP + dt / 0.8);
    else if (S.hintP > S.hintTarget) S.hintP = Math.max(S.hintTarget, S.hintP - dt / 0.3);
  }

  tick(dt) { this.advance(dt); this._frame(); }

  // ───────────── кадр ─────────────
  _frame() {
    const S = this.S, d = this.dom, world = this.world; if (!S) return;
    const cam = world.camera;
    const w = easeIO(S.bpP);
    this.rig.apply(S.t, w, S.t);
    if (S.def.kind === 'problem') {
      d.cond.style.opacity = String(clamp((S.t - 0.1) / 0.5) * (1 - clamp(w * 2.2)));
      d.cond.style.visibility = w >= 0.5 ? 'hidden' : 'visible';
    } else {
      d.th.style.opacity = String(clamp((S.t - 0.1) / 0.5));
    }
    // чертёж
    if (S.def.kind === 'problem') {
      d.bp.style.opacity = String(clamp((w - 0.35) / 0.4));
      d.bp.style.transform = `translateX(${((1 - clamp(w)) * 80).toFixed(1)}px)`;
      if (S.hintEl) { S.hintEl.style.display = S.hintP > 0 ? 'block' : 'none'; d.bp.classList.toggle('hinted', S.hintP > 0); }
      if (S.hintEl) S.hintEl.style.clipPath = `inset(0 ${((1 - easeIO(S.hintP)) * 100).toFixed(1)}% 0 0)`;
    }
    const wipe = w * 1920;
    d.scan.style.opacity = w > 0.001 && w < 0.999 ? '1' : '0';
    d.scan.style.left = wipe.toFixed(1) + 'px';
    // блок-зоны подписей
    const bl = this.labels.blocked; bl.length = 0;
    if (S.def.kind === 'problem') {
      if (w < 0.5) bl.push({ x: 56, y: 120, w: 720, h: S.panelFull || d.cond.offsetHeight });
      else bl.push({ x: 1224, y: 44, w: 640, h: 992 });
    } else if (S.def.lines) bl.push({ x: 56, y: 120, w: 760, h: d.th.offsetHeight });
    bl.push({ x: 20, y: 960, w: 340, h: 110 });
    this.labels.layout(cam, S.t, wipe);
    d.fade.style.opacity = String(this.fadeV);
    // сфера неба следует за камерой
    S.sky.position.copy(cam.position); S.sky.scale.setScalar(cam.far * 0.9);
    S.sky.updateMatrixWorld();
    world.render(S.scene, null, w);
  }

  // ───────────── для проверок ─────────────
  state() {
    const S = this.S, d = this.dom, r = this.world.renderer.info;
    if (!S) return { slide: 0 };
    const rc = (el) => { const b = el.getBoundingClientRect(), s = this.world.ui, o = d.wrap.getBoundingClientRect(); return { x: (b.left - o.left) / s, y: (b.top - o.top) / s, w: b.width / s, h: b.height / s }; };
    const phase = S.def.kind === 'problem' ? (this.step >= 2 ? 'hint' : this.step === 1 ? 'bp' : S.t < T0 ? 'hold' : S.condDone ? 'done' : 'cond') : 'theory';
    const panel = S.def.kind === 'problem' ? (this.step >= 1 ? d.bp : d.cond) : (S.def.lines ? d.th : null);
    return {
      slide: this.n, step: this.step, phase, t: S.t, endT: S.endT,
      labels: this.labels.rects(), panelRect: panel ? rc(panel) : null,
      panelScroll: panel ? { sh: panel.scrollHeight, ch: panel.clientHeight } : null,
      calls: r.render.calls, tris: r.render.triangles, errors: this.errors.slice(),
      gotoRect: rc(d.gt.querySelector('.btn')), cntRect: rc(d.gt.querySelector('.cnt')),
      hint: S.hintEl ? { visible: S.hintP > 0.99, text: S.hintEl.textContent } : null,
      bpText: d.bp.textContent,
    };
  }
  seek(p) {
    const S = this.S; if (!S || S.def.kind !== 'problem') return;
    const target = T0 + clamp(p) * (S.endT - T0);
    if (this.step !== 0 || target < S.t) this._swap(this.n, 0);
    const S2 = this.S;
    while (S2.t < target - 1e-6) this._advance1(Math.min(1 / 30, target - S2.t));
    this._frame();
  }
}
