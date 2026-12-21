// Колода: один лист с областями слайдов, камера, шаги, переходы, отрисовка.
import { clamp, lerp, ease } from './util.js';
import { drawGrid } from './figure.js';
import { REG, frame, Theory, Example, Chapter, Hook, Summary } from './slides.js';

const GAP = 1400;

export class Deck {
  constructor(content, figs, dom, o = {}) {
    this.c = content; this.figs = figs; this.dom = dom; this.capture = !!o.capture;
    this.now = 0; this.moves = []; this.camBase = { x: 0, y: 0, s: 1 }; this.visited = new Set(); this.pending = null; this.busyUntil = -1;
    this.onChange = o.onChange || (() => {});
    this.slides = []; this.layout();
  }
  /* области листа: змейка по рядам */
  layout() {
    const defs = this.c.slides; const pos = [];
    let col = 0, row = 0, dir = 1; const rowCap = [7, 6, 6, 6];
    let inRow = 0, hookIdx = 0;
    defs.forEach((d, i) => {
      if (d.kind === 'finale') { pos.push(null); return; }
      pos.push({ col, row });
      inRow++;
      if (inRow >= rowCap[row]) { row++; inRow = 0; dir = -dir; if (row === 1) col = 6; else col = col; }
      else col += dir;
    });
    const R = (p) => ({ x: p.col * (REG.w + GAP), y: p.row * (REG.h + GAP), w: REG.w, h: REG.h });
    let th = 0, ex = 0, chNo = 0; let curCh = null;
    const chKeys = Object.keys(this.c.chapters);
    defs.forEach((d, i) => {
      const region = pos[i] ? R(pos[i]) : R(pos[hookIdx]);
      let s;
      if (d.kind === 'hook') { s = new Hook(this, d, i, region); hookIdx = i; this.hook = s; }
      else if (d.kind === 'theory') s = new Theory(this, d, i, region, this.figs[d.fig], ++th);
      else if (d.kind === 'chapter') { chNo = chKeys.indexOf(d.ch) + 1; curCh = this.c.chapters[d.ch]; s = new Chapter(this, d, i, region, curCh, chNo); }
      else if (d.kind === 'example') s = new Example(this, d, i, region, this.figs[d.fig], ++ex, this.c.chapters[d.ch], chKeys.indexOf(d.ch) + 1);
      else if (d.kind === 'finale') { s = new Hook(this, d, i, region, { finale: true, hookRegion: this.hook.region }); this.finale = s; }
      else if (d.kind === 'summary') s = new Summary(this, d, i, region, this.c.chapters);
      s.chNo = s.chNo || (d.ch ? chKeys.indexOf(d.ch) + 1 : 0);
      this.slides.push(s);
    });
    // габарит листа — для общего плана в финале
    let a = Infinity, b = Infinity, c2 = -Infinity, d2 = -Infinity;
    for (const s of this.slides) { a = Math.min(a, s.region.x); b = Math.min(b, s.region.y); c2 = Math.max(c2, s.region.x + s.region.w); d2 = Math.max(d2, s.region.y + s.region.h); }
    this.sheet = { x: a, y: b, w: c2 - a, h: d2 - b };
    if (this.finale) this.finale.sheet = this.sheet;
    this.N = this.slides.length;
  }
  buildDom() {
    for (const s of this.slides) { s.build(); s.hud.style.visibility = 'hidden'; s.hud.style.opacity = '0'; this.dom.hud.appendChild(s.hud); }
  }
  layoutDom() { for (const s of this.slides) if (s.layout) { s.hud.style.visibility = 'hidden'; s.hud.style.display = ''; s.setStep(s.steps - 1, -1e9, true); s.layout(); s.setStep(0, -1e9, true); } }

  /* ── камера ── */
  camAt(t) {
    let cam = this.camBase;
    for (const m of this.moves) {
      if (t < m.t0) break;
      const p = clamp((t - m.t0) / m.dur); const e = (m.ease || ease.inOutCubic)(p);
      const s = Math.exp(lerp(Math.log(m.from.s), Math.log(m.to.s), e)) * (1 - (m.arc || 0) * Math.sin(Math.PI * e));
      cam = { x: lerp(m.from.x, m.to.x, e), y: lerp(m.from.y, m.to.y, e), s };
    }
    return cam;
  }
  moveTo(to, dur, o = {}) {
    const t0 = o.t0 ?? this.now; const from = this.camAt(t0);
    this.moves = this.moves.filter((m) => m.t0 + m.dur > t0 - 5).filter((m) => m.t0 <= t0);
    this.camBase = this.camAt(t0); this.moves = [];
    const dist = Math.hypot(to.x - from.x, to.y - from.y) * Math.min(from.s, to.s);
    const arc = o.arc ?? clamp(dist / 9000, 0, 0.42);
    this.moves.push({ from, to, t0, dur, arc, ease: o.ease });
    if (o.settle) { const tt = t0 + dur; this.moves.push({ from: to, to: o.settle, t0: tt, dur: o.settleDur || 1.3, arc: 0, ease: ease.outCubic }); }
  }
  jump(to) { this.camBase = to; this.moves = []; }
  moveEnd() { let e = -1e9; for (const m of this.moves) e = Math.max(e, m.t0 + m.dur); return e; }
  get overview() { const S = this.cur; return S && S.def.kind === 'finale' && S.def.lines[S.step] && S.def.lines[S.step].act === 'overview'; }

  /* ── навигация ── */
  get cur() { return this.slides[this.i]; }
  start(n = 0, k = 0) { this.i = n; this.goInstant(n, k); }
  goInstant(n, k = 0) {
    if (this.cur && this.cur !== this.slides[n]) this.leave(this.cur, -1e9);
    this.i = n; const S = this.cur; this.visited.add(n);
    for (const s of this.slides) if (s !== S) { s.hud.style.visibility = 'hidden'; s.hud.style.opacity = '0'; }
    S.out = null; S.inT = -1e9; S.setStep(k, this.now, true); this.jump(S.cam(k)); this.prev = null; this.onChange(this);
  }
  leave(S, t) { S.out = t; if (S.state) S.state.endHl(this.now); }
  go(n, k = 0, o = {}) {
    n = clamp(Math.round(n), 0, this.N - 1);
    if (o.instant || this.capture && o.instant !== false) return this.goInstant(n, k);
    if (n === this.i) return this.setStep(k, { instant: true });
    const A = this.cur, B = this.slides[n]; const t = this.now;
    this.leave(A, t); this.prev = A; this.i = n; this.visited.add(n);
    const from = this.camAt(t), to = B.cam(k);
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    const D = o.fast ? 0.75 : clamp(0.95 + dist / 5200, 1.05, 1.9);
    const enter = { x: to.x, y: to.y, s: to.s * 1.1 };
    this.moveTo(enter, D, { settle: to, settleDur: 1.25 });
    const tIn = t + D * 0.55; B.out = null; B.inT = tIn - 0.05; B.setStep(k, tIn, !!o.fast);
    this.busyUntil = tIn; this.onChange(this);
  }
  setStep(k, o = {}) {
    const S = this.cur; S.setStep(k, this.now, !!o.instant);
    this.moveTo(S.cam(k), o.instant ? 0.5 : 0.9);
    this.onChange(this);
  }
  next() {
    if (this.now < this.busyUntil) { this.pending = 'next'; return; }
    const S = this.cur;
    if (!S.stepDone(this.now)) { S.finishStep(this.now); return; }
    if (S.step + 1 < S.steps) this.setStep(S.step + 1);
    else if (this.i + 1 < this.N) this.go(this.i + 1, 0);
  }
  back() {
    if (this.now < this.busyUntil) { this.pending = 'back'; return; }
    const S = this.cur;
    if (S.step > 0) this.setStep(S.step - 1, { instant: true });
    else if (this.i > 0) { const P = this.slides[this.i - 1]; this.go(this.i - 1, P.steps - 1, { fast: true }); }
  }
  replay() { const S = this.cur; S.setStep(0, this.now, false); S.inT = this.now - 0.4; this.moveTo(S.cam(0), 0.8); this.onChange(this); }

  /* ── кадр ── */
  frame(ctx, dt) {
    this.now += dt;
    if (this.pending && this.now >= this.busyUntil) { const p = this.pending; this.pending = null; p === 'next' ? this.next() : this.back(); }
    const t = this.now; const cam = this.camAt(t); this.camNow = cam;
    drawGrid(ctx, cam);
    const vw = 1920 / cam.s, vh = 1080 / cam.s, vx = cam.x - vw / 2, vy = cam.y - vh / 2;
    for (const s of this.slides) {
      const r = s.region;
      if (r.x > vx + vw || r.x + r.w < vx || r.y > vy + vh || r.y + r.h < vy) continue;
      const mode = s === this.cur || s === this.prev ? 'current' : this.visited.has(s.idx) ? 'past' : 'future';
      if (mode !== 'current') {     // соседи видны в полёте камеры и на общем плане, в покое гаснут
        const k = this.overview ? 1 : 1 - clamp((t - this.moveEnd()) / 0.6); if (k <= 0) continue;
        ctx.save(); ctx.globalAlpha = k; s.draw(ctx, cam, t, mode); ctx.restore(); continue;
      }
      s.draw(ctx, cam, t, mode);
    }
    // белое поле под колонкой текста: появляется вместе с текстом, в полёте камеры лист виден целиком
    let bk = 0; for (const s of [this.prev, this.cur]) if (s && s.backdrop) { const a = clamp((t - s.inT) / 0.4) * (s.out != null ? 1 - clamp((t - s.out) / 0.3) : 1); bk = Math.max(bk, a); }
    if (bk > 0.001) {
      const g = ctx.createLinearGradient(960, 0, 1010, 0); g.addColorStop(0, 'rgba(255,255,255,' + bk + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = 'rgba(255,255,255,' + bk + ')'; ctx.fillRect(0, 0, 962, 1080); ctx.fillStyle = g; ctx.fillRect(960, 0, 50, 1080);
    }
    // белая полоса под верхней строкой (раздел, прогресс, счётчик): чертёж под ней не просвечивает
    { const g = ctx.createLinearGradient(0, 84, 0, 104); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, 1920, 86); ctx.fillStyle = g; ctx.fillRect(0, 84, 1920, 20); }
    for (const s of [this.prev, this.cur]) if (s) { s.update(t); s.hudAlpha(t); }
    if (this.prev && this.prev.out != null && t - this.prev.out > 0.4) { this.prev.hud.style.visibility = 'hidden'; this.prev = null; }
  }
  state() {
    const S = this.cur; return { slide: this.i + 1, step: S.step, steps: S.steps, kind: S.def.kind, title: S.title(), cam: this.camNow, busy: this.now < this.busyUntil, done: S.stepDone(this.now) };
  }
}
