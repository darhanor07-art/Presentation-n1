// Слайды на одном листе: вопрос-крючок, теория, карточка главы, пример, ответ на вопрос, самостоятельная работа.
// Каждый слайд — область листа (мир) + свой слой текста (HUD). Время — абсолютное (секунды), всё детерминировано.
import { clamp, lerp, ease, L, esc, richHTML, richRuns } from './util.js';
import { FigState, placeFig, elBBox, drawFigure, C } from './figure.js';
import { KLine } from './text.js';

export const REG = { w: 2400, h: 1500 };
// экранные зоны: правая половина под чертёж (левая занята текстом)
export const ZONE = { fig: { x: 1010, y: 150, w: 830, h: 790 }, full: { x: 140, y: 120, w: 1640, h: 860 } };

const FONT = 'Inter, "DejaVu Sans", sans-serif';
const DISPLAY = '"Inter Display", Inter, sans-serif';
const RU = (v) => L(v, 'ru');
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

/* камера: кадрировать мировой прямоугольник в экранную зону */
export function frame(rect, zone, zoom = 1) {
  const s = Math.min(zone.w / rect.w, zone.h / rect.h) * zoom;
  const cx = rect.x + rect.w / 2, cy = rect.y + rect.h / 2;
  const zx = zone.x + zone.w / 2, zy = zone.y + zone.h / 2;
  return { x: cx - (zx - 960) / s, y: cy - (zy - 540) / s, s };
}
const pastActs = (list) => (list || []).map((a) => (a[0] === '*' ? '+' + a.slice(1) : a));
const grow = (r, m) => ({ x: r.x - m, y: r.y - m, w: r.w + 2 * m, h: r.h + 2 * m });
const union = (a, b) => { if (!a) return b; if (!b) return a; const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y); return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y }; };

/* ── базовый класс ── */
class Slide {
  constructor(deck, def, idx, region) {
    this.deck = deck; this.def = def; this.idx = idx; this.region = region;
    this.steps = 1; this.step = 0; this.stepT = 0; this.hud = el('div', 'hs hs-' + def.kind); this.lastStep = 0;
    this.out = null;
  }
  get notes() { return RU(this.def.notes); }
  title() { return ''; }
  section() { return ''; }
  build() {}
  setStep(k, t) { this.step = k; this.stepT = t; this.lastStep = Math.max(this.lastStep, k); }
  stepDone(t) { return true; }
  finishStep(t) { return t; }
  update(t) {}
  draw(ctx, cam, t, mode) {}
  cam(k) { return frame(this.region, ZONE.full); }
  get backdrop() { return this.def.kind !== 'chapter'; }
  hudAlpha(t) {
    // появление (после подлёта камеры) и уход
    const a = clamp((t - this.inT) / 0.4);
    const o = this.out != null ? 1 - clamp((t - this.out) / 0.3) : 1;
    const v = a * o; const st = this.hud.style; const op = v.toFixed(3);
    if (st.opacity !== op) st.opacity = op;
    const dx = this.out != null ? -28 * ease.inQuad(clamp((t - this.out) / 0.3)) : 0;
    const tr = `translateX(${dx.toFixed(1)}px)`; if (st.transform !== tr) st.transform = tr;
    st.visibility = v <= 0.001 ? 'hidden' : 'visible';
  }
}

/* ── слайд с чертежом справа ── */
class FigSlide extends Slide {
  constructor(deck, def, idx, region, fig) {
    super(deck, def, idx, region); this.fig = fig;
    this.place = placeFig(fig, { x: region.x + 1120, y: region.y + 170, w: 1180, h: 1160 });
    this.state = new FigState(fig);
  }
  baseCam() { return frame(grow(this.place.bbox, 30), ZONE.fig); }
  focusCam(names, maxZoom = 1.5) {
    const els = names.flatMap((n) => this.state.els(n));
    const bb = elBBox(this.fig, this.place, els); const base = this.baseCam();
    if (!bb) return base;
    const all = this.place.bbox; if (bb.w * bb.h > all.w * all.h * 0.42) return base;
    const want = frame(grow(bb, 130), ZONE.fig); const s = Math.min(want.s, base.s * maxZoom);
    if (s <= base.s * 1.05) return base;
    // центр — между фокусом и центром чертежа, чтобы фигура не уходила из кадра
    const cx = lerp(want.x, base.x, 0.4), cy = lerp(want.y, base.y, 0.4);
    return { x: cx, y: cy, s };
  }
  drawFig(ctx, cam, t, mode) {
    drawFigure(ctx, this.fig, this.state, this.place, cam, t, { alpha: mode === 'future' ? 0.22 : 1, textMin: this.fig.textMin });
  }
}

/* ── теория ── */
export class Theory extends FigSlide {
  constructor(deck, def, idx, region, fig, num) { super(deck, def, idx, region, fig); this.num = num; this.steps = def.lines.length + 1; }
  title() { return RU(this.def.title); }
  section() { return 'Объяснение · ' + this.num + ' из 6'; }
  build() {
    const h = this.hud;
    h.appendChild(el('h1', 'ttl', richHTML(RU(this.def.title))));
    const box = el('div', 'lines'); h.appendChild(box);
    this.lines = this.def.lines.map((l) => { const k = new KLine(RU(l) || l.m, { cls: 'th' }); box.appendChild(k.el); return k; });
  }
  setStep(k, t, instant) {
    super.setStep(k, t);
    this.state.reset();
    this.def.lines.forEach((l, i) => { if (i + 1 < k) this.state.acts(pastActs(l.fig), -1e9, 0); });
    if (k >= 1) { const l = this.def.lines[k - 1]; this.state.acts(instant ? pastActs(l.fig) : l.fig, instant ? -1e9 : t + 0.2); }
    this.lines.forEach((ln, i) => {
      const on = i + 1 <= k; ln.el.style.display = on ? '' : 'none';
      ln.el.classList.toggle('past', i + 1 < k); ln.el.classList.toggle('cur', i + 1 === k);
      if (on) ln.start(i + 1 < k || instant ? -1e9 : t);
    });
  }
  stepDone(t) { const k = this.step; if (k === 0) return true; const ln = this.lines[k - 1]; return t - ln.t0 >= ln.writeEnd; }
  finishStep(t) { const k = this.step; if (k > 0) { const ln = this.lines[k - 1]; ln.t0 = t - ln.end - 0.01; } return t; }
  update(t) { this.lines.forEach((ln, i) => { if (i + 1 <= this.step) ln.update(t); }); }
  cam(k) {
    return this.baseCam();
  }
  draw(ctx, cam, t, mode) { this.drawFig(ctx, cam, t, mode); }
}

/* ── пример (разбор задачи из файла) ── */
export class Example extends FigSlide {
  constructor(deck, def, idx, region, fig, exNo, chapter, chNo) {
    super(deck, def, idx, region, fig); this.exNo = exNo; this.chapter = chapter; this.chNo = chNo;
    this.S = def.steps.length; this.steps = this.S + 3;     // 0 условие · 1 дано/найти · 2..S+1 решение · S+2 ответ
  }
  title() { return 'Задача №' + this.def.num; }
  section() { return 'Разбор · ' + RU(this.chapter.name); }
  build() {
    const h = this.hud; const d = this.def;
    const head = el('div', 'exh');
    head.appendChild(el('div', 'exn', '№' + d.num));
    const ht = el('div', 'ext'); ht.appendChild(el('div', 'exs', esc(RU(d.title)))); head.appendChild(ht);
    h.appendChild(head);
    const rail = el('div', 'rail'); this.railItems = ['Условие', 'Дано', 'Решение', 'Ответ'].map((s) => { const r = el('span', 'ri', esc(s)); rail.appendChild(r); return r; }); h.appendChild(rail);
    const cond = el('div', 'cond'); h.appendChild(cond); this.condBox = cond;
    this.cond = new KLine(RU(d.text), { cls: 'ct', onToken: (tok, tt) => this.onToken(tok, tt) }); cond.appendChild(this.cond.el);
    const dn = el('div', 'dano'); this.danoBox = dn;
    dn.appendChild(el('div', 'dl', '<b>Дано:</b> ' + RU(d.dano).map((s) => richHTML(s)).join('; ')));
    dn.appendChild(el('div', 'dl', '<b>Найти:</b> ' + richHTML(RU(d.naiti))));
    h.appendChild(dn);
    const sol = el('div', 'sol'); this.solBox = sol; h.appendChild(sol);
    this.sl = d.steps.map((st, i) => { const k = new KLine((st.ru || st.m), { cls: 'sl' + (st.m ? ' m' : '') }); const row = el('div', 'srow'); row.appendChild(el('span', 'sn', String(i + 1))); row.appendChild(k.el); sol.appendChild(row); k.row = row; return k; });
    const ans = el('div', 'ans', '<b>Ответ:</b> ' + esc(d.answer.letter) + ') ' + richHTML(d.answer.text)); this.ansEl = ans; sol.appendChild(ans);
    const opts = el('div', 'opts'); this.opts = d.options.map((o, i) => { const s = el('span', 'op', '<b>' + 'ABCDE'[i] + ')</b> ' + richHTML(o)); opts.appendChild(s); return s; });
    const ring = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); ring.setAttribute('class', 'ring'); ring.innerHTML = '<path/>'; opts.appendChild(ring); this.ring = ring;
    h.appendChild(opts); this.optsBox = opts;
  }
  layout() {
    // после загрузки шрифтов: ужатое условие, блоки «Дано» и решения под ним, подгонка кегля решения
    this.optsBox.style.top = (970 - this.optsBox.offsetHeight) + 'px';
    const top0 = this.condBox.offsetTop;
    this.danoTop = top0; this.danoBox.style.top = this.danoTop + 'px';
    const solTop = this.danoTop + this.danoBox.offsetHeight + 26; this.solBox.style.top = solTop + 'px';
    const maxH = this.optsBox.offsetTop - solTop - 22;
    // худший случай: все шаги, кроме последнего, уже «прошлые» (мельче), последний — текущий, плюс ответ
    this.sl.forEach((l, i) => { l.row.style.display = ''; l.row.classList.toggle('past', i < this.S - 1); l.row.classList.toggle('cur', i === this.S - 1); });
    this.ansEl.style.display = '';
    let fs = 40; this.solBox.style.fontSize = fs + 'px';
    while (this.solBox.scrollHeight > maxH && fs > 30) { fs -= 1; this.solBox.style.fontSize = fs + 'px'; }
    this.solFs = fs; this.solOver = this.solBox.scrollHeight > maxH;
    // кольцо вокруг верного варианта
    const i = 'ABCDE'.indexOf(this.def.answer.letter); const op = this.opts[i];
    const ob = this.optsBox.getBoundingClientRect(), r = op.getBoundingClientRect(), sc = ob.width / this.optsBox.offsetWidth || 1;
    const x = (r.left - ob.left) / sc, y = (r.top - ob.top) / sc, w = r.width / sc, hh = r.height / sc;
    const cx = x + w / 2, cy = y + hh / 2, rx = w / 2 + 22, ry = hh / 2 + 14;
    let dpath = ''; for (let j = 0; j <= 48; j++) { const a = -Math.PI * 0.62 + (j / 48) * Math.PI * 2.12; const wob = 1 + 0.03 * Math.sin(j * 0.9); dpath += (j ? 'L' : 'M') + (cx + Math.cos(a) * rx * wob).toFixed(1) + ' ' + (cy + Math.sin(a) * ry * wob).toFixed(1) + ' '; }
    const p = this.ring.querySelector('path'); p.setAttribute('d', dpath); this.ringLen = p.getTotalLength ? p.getTotalLength() : 1000;
    p.style.strokeDasharray = this.ringLen; p.style.strokeDashoffset = this.ringLen;
  }
  onToken(tok, tt) { for (const id of tok.ids) if (this.state.has(id)) this.state.hl(id, tt, tt + 1.8); }
  applyCondTokens(t) { for (const tok of this.cond.tokens) for (const id of tok.ids) if (this.state.has(id)) this.state.show(id, t); }
  setStep(k, t, instant) {
    super.setStep(k, t);
    this.state.reset();
    if (k > 0) this.applyCondTokens(-1e9);
    this.cond.start(k > 0 || instant ? -1e9 : t + 0.1);
    if (k === 0 && instant) this.applyCondTokens(-1e9);
    for (let i = 0; i < this.S; i++) {
      const sk = i + 2; const ln = this.sl[i]; const on = k >= sk;
      ln.row.style.display = on ? '' : 'none'; ln.row.classList.toggle('cur', k === sk); ln.row.classList.toggle('past', k > sk);
      if (on) {
        const past = k > sk || instant; ln.start(past ? -1e9 : t + 0.15);
        this.state.acts(past ? pastActs(this.def.steps[i].fig) : this.def.steps[i].fig, past ? -1e9 : t + 0.25, past ? 0 : 0.12);
      }
    }
    // ответ: найденные элементы ещё раз подсвечиваются
    if (k === this.S + 2) { const found = this.def.steps.flatMap((st) => (st.fig || []).filter((a) => a[0] === '~').map((a) => '*' + a.slice(1))); this.state.acts(found, instant ? -1e9 : t + 0.3, 0); }
    this.ansT = k === this.S + 2 ? (instant ? -1e9 : t) : 1e9;
    this.ansEl.style.display = k === this.S + 2 ? '' : 'none';
    this.railItems.forEach((r, i) => r.classList.toggle('on', i === (k === 0 ? 0 : k === 1 ? 1 : k <= this.S + 1 ? 2 : 3)));
    this.compactT = k >= 1 ? (k === 1 && !instant ? t : -1e9) : 1e9;
    this.danoT = k >= 1 ? (k === 1 && !instant ? t + 0.3 : -1e9) : 1e9;
  }
  stepDone(t) {
    const k = this.step;
    if (k === 0) return t - this.cond.t0 >= this.cond.writeEnd;
    if (k >= 2 && k <= this.S + 1) { const ln = this.sl[k - 2]; return t - ln.t0 >= ln.writeEnd; }
    return true;
  }
  finishStep(t) {
    const k = this.step;
    if (k === 0) { this.cond.t0 = t - this.cond.end - 0.01; this.applyCondTokens(t - 2); }
    if (k >= 2 && k <= this.S + 1) { const ln = this.sl[k - 2]; ln.t0 = t - ln.end - 0.01; }
    return t;
  }
  update(t) {
    if (this.step === 0 || this.cond.t0 < -1e8) this.cond.update(t);
    // ужатие условия
    const c = ease.inOutCubic(clamp((t - this.compactT) / 0.4));
    this.condBox.style.opacity = (1 - c).toFixed(3); this.condBox.style.transform = `translateY(${(-18 * c).toFixed(1)}px)`;
    this.condBox.style.visibility = c >= 1 ? 'hidden' : 'visible';
    const d = clamp((t - this.danoT) / 0.35); this.danoBox.style.opacity = d.toFixed(3); this.danoBox.style.transform = `translateY(${((1 - ease.outCubic(d)) * 14).toFixed(1)}px)`;
    this.sl.forEach((ln, i) => { if (this.step >= i + 2) ln.update(t); });
    // ответ: кольцо вокруг варианта, остальные гаснут
    const a = clamp((t - this.ansT - 0.15) / 0.8); const p = this.ring.querySelector('path');
    if (p) { p.style.strokeDashoffset = (this.ringLen * (1 - ease.inOutCubic(a))).toFixed(1); p.style.opacity = a > 0 ? '1' : '0'; }
    const dim = clamp((t - this.ansT - 0.7) / 0.4);
    this.opts.forEach((o, i) => { const on = 'ABCDE'[i] === this.def.answer.letter; o.style.opacity = on ? '1' : (1 - 0.6 * dim).toFixed(3); o.classList.toggle('win', on && a > 0.6); });
    const aa = clamp((t - this.ansT - 0.35) / 0.35); this.ansEl.style.opacity = aa.toFixed(3);
  }
  cam(k) {
    if (k <= 1 || k >= this.S + 2) return this.baseCam();
    const st = this.def.steps[k - 2]; const names = (st.fig || []).filter((a) => a[0] === '*').map((a) => a.slice(1));
    return this.focusCam(names, 1.3);
  }
  draw(ctx, cam, t, mode) { this.drawFig(ctx, cam, t, mode); }
}

/* текст с нижними индексами на canvas (m_a, h_b); возвращает ширину */
function drawRuns(ctx, text, x, y, px, weight) {
  let cx = x; for (const r of richRuns(text)) { const f = r.sub ? px * 0.62 : px; ctx.font = `${weight} ${f}px ${FONT}`; ctx.fillText(r.t, cx, r.sub ? y + px * 0.2 : y); cx += ctx.measureText(r.t).width; }
  return cx - x;
}

/* ── карточка главы (типа задач): живёт на листе, камера смотрит на неё целиком ── */
export class Chapter extends Slide {
  constructor(deck, def, idx, region, chapter, chNo) { super(deck, def, idx, region); this.ch = chapter; this.chNo = chNo; this.steps = 1; }
  title() { return RU(this.ch.name); }
  section() { return 'Разбор · тип ' + this.chNo + ' из 5'; }
  cam() { return frame({ x: this.region.x + 160, y: this.region.y + 180, w: 2080, h: 1140 }, ZONE.full); }
  draw(ctx, cam, t, mode) {
    const R = this.region; const W = (x, y) => [(R.x + x - cam.x) * cam.s + 960, (R.y + y - cam.y) * cam.s + 540];
    const s = cam.s; const lt = mode === 'future' ? -1 : mode === 'past' ? 99 : t - this.stepT;
    const a = (d, dur = 0.5) => clamp((lt - d) / dur);
    ctx.save(); ctx.textBaseline = 'alphabetic';
    const al = mode === 'future' ? 0.25 : 1;
    // правило-линейка сверху
    const r1 = ease.outCubic(a(0.05, 0.7)); ctx.strokeStyle = C.ink; ctx.lineWidth = Math.max(2, 4 * s);
    let [x0, y0] = W(200, 300); let [x1] = W(200 + 2000 * r1, 300); ctx.globalAlpha = al; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); ctx.stroke();
    // название главы — крупно, по буквам (кегль подгоняется под ширину листа)
    const name = RU(this.ch.name); ctx.font = `700 ${210 * s}px ${DISPLAY}`; ctx.fillStyle = C.ink;
    const nw = ctx.measureText(name).width / s; const nfs = nw > 2000 ? 210 * 2000 / nw : 210; ctx.font = `700 ${nfs * s}px ${DISPLAY}`;
    const shown = Math.floor(clamp((lt - 0.25) / 0.05, 0, name.length)); ctx.globalAlpha = al; ctx.fillText(mode === 'past' ? name : name.slice(0, shown), ...W(186, 560));
    // формула + оранжевая черта
    const fa = a(0.25 + name.length * 0.05, 0.45); ctx.globalAlpha = al * fa; ctx.font = `600 ${110 * s}px ${FONT}`; ctx.fillStyle = C.ink;
    const fx = W(200, 800); const fw = drawRuns(ctx, this.ch.formula, fx[0], fx[1], 110 * s, 600);
    const ua = ease.outCubic(a(0.45 + name.length * 0.05, 0.45)); ctx.fillStyle = C.acc; ctx.fillRect(fx[0], fx[1] + 26 * s, fw * ua, 12 * s);
    // номера задач из файла
    const base = 0.7 + name.length * 0.05; ctx.font = `600 ${58 * s}px ${FONT}`; ctx.fillStyle = C.muted; ctx.globalAlpha = al * a(base, 0.4);
    ctx.fillText('Задачи из файла', ...W(200, 1010));
    let x = 200; const nums = this.ch.file;
    nums.forEach((n, i) => {
      const isEx = this.ch.ex.includes(n); const q = a(base + 0.15 + i * 0.08, 0.3); const txt = '№' + n;
      ctx.font = `700 ${92 * s}px ${FONT}`; const w = ctx.measureText(txt).width / s + 56;
      const [bx, by] = W(x, 1060); ctx.globalAlpha = al * q;
      if (isEx) { ctx.fillStyle = C.acc; ctx.fillRect(bx, by, w * s, 140 * s); ctx.fillStyle = '#FFFFFF'; }
      else { ctx.strokeStyle = C.ink; ctx.lineWidth = Math.max(1.5, 3 * s); ctx.strokeRect(bx, by, w * s, 140 * s); ctx.fillStyle = C.ink; }
      ctx.fillText(txt, bx + 28 * s, by + 102 * s); x += w + 28;
    });
    ctx.globalAlpha = al * a(base + 0.4 + nums.length * 0.08, 0.4); ctx.font = `600 ${54 * s}px ${FONT}`; ctx.fillStyle = C.ink;
    ctx.fillText('Разбираем: №' + this.ch.ex.join(' и №'), ...W(200, 1300));
    ctx.fillStyle = C.muted; ctx.textAlign = 'right'; ctx.fillText('Тип ' + this.chNo + ' из 5', ...W(2200, 1300)); ctx.textAlign = 'left';
    ctx.restore();
  }
}

/* ── вопрос-крючок / ответ: анимация фермы или верёвки 3-4-5 ── */
export class Hook extends Slide {
  constructor(deck, def, idx, region, opts = {}) { super(deck, def, idx, region); this.steps = def.lines.length; this.finale = !!opts.finale; this.hookRegion = opts.hookRegion || region; this.sheet = opts.sheet; }
  title() { return RU(this.def.title); }
  section() { return this.finale ? 'Ответ на вопрос урока' : 'Вопрос урока'; }
  build() {
    const h = this.hud;
    const box = el('div', 'hlines'); h.appendChild(box);
    this.lines = this.def.lines.map((l, i) => { const k = new KLine(RU(l), { cls: i === 0 && !this.finale ? 'q0' : 'hl' }); box.appendChild(k.el); return k; });
  }
  setStep(k, t, instant) {
    super.setStep(k, t);
    this.lines.forEach((ln, i) => { const on = i <= k; ln.el.style.display = on ? '' : 'none'; ln.el.classList.toggle('past', i < k && (this.finale || i > 0)); if (on) ln.start(i < k || instant ? -1e9 : t + (i === 0 ? 0.1 : 0)); });
    this.actT = {}; this.def.lines.forEach((l, i) => { if (i <= k) this.actT[l.act] = i < k || instant ? -1e9 : t + 0.3; });
  }
  stepDone(t) { const ln = this.lines[this.step]; return t - ln.t0 >= ln.writeEnd; }
  finishStep(t) { const ln = this.lines[this.step]; ln.t0 = t - ln.end - 0.01; return t; }
  update(t) { this.lines.forEach((ln, i) => { if (i <= this.step) ln.update(t); }); }
  animRect() { const R = this.hookRegion; return { x: R.x + 1150, y: R.y + 200, w: 1150, h: 1100 }; }
  cam(k) {
    const act = this.def.lines[k] && this.def.lines[k].act;
    if (act === 'overview' && this.sheet) return frame(this.sheet, { x: 60, y: 60, w: 1800, h: 960 });
    return frame(this.animRect(), ZONE.fig);
  }
  at(name) { if (this.actT && this.actT[name] != null) return this.actT[name]; return this.finale ? -1e9 : 1e9; }
  draw(ctx, cam, t, mode) {
    // одна сцена на листе: пока идёт финал (или после него) её рисует финал своими моментами, иначе — вопрос-крючок
    const fin = this.deck.finale; const finOn = fin && fin.lastStep >= 0 && this.deck.visited.has(fin.idx);
    if (this.finale) { if (mode === 'future') return; this.drawScene(ctx, cam, t, mode === 'past' ? 'current' : mode, this); return; }
    if (finOn) return;
    this.drawScene(ctx, cam, t, mode, this);
  }
  /* общая сцена для вопроса и ответа; src — слайд, чьи моменты действий используются */
  drawScene(ctx, cam, t, mode, src) {
    const R = this.animRect(); const W = (x, y) => [(R.x + x - cam.x) * cam.s + 960, (R.y + y - cam.y) * cam.s + 540];
    const s = cam.s; const al = mode === 'future' ? 0.25 : 1; const T = (n) => (mode === 'past' ? -1e9 : src.at(n));
    ctx.save(); ctx.globalAlpha = al; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (this.def.anim === 'truss') this.truss(ctx, W, s, t, T, mode); else this.rope(ctx, W, s, t, T, mode);
    ctx.restore();
  }
  truss(ctx, W, s, t, T, mode) {
    const show = clamp((t - T('show')) / 0.6);
    // четырёхугольник на шарнирах: угол 90° → 58° после толчка
    const pq = ease.inOutCubic(clamp((t - T('pushQuad') - 0.35) / 1.2));
    const ang = (90 - 32 * pq) * Math.PI / 180; const side = 360;
    const q0 = [80, 820], q1 = [80 + side, 820], q3 = [80 + side * Math.cos(ang), 820 - side * Math.sin(ang)], q2 = [q1[0] + q3[0] - q0[0], q3[1]];
    const rod = (a, b, col = C.ink) => { ctx.strokeStyle = col; ctx.lineWidth = Math.max(4, 16 * s); ctx.beginPath(); ctx.moveTo(...W(...a)); ctx.lineTo(...W(...b)); ctx.stroke(); };
    const pin = (p) => { ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = C.ink; ctx.lineWidth = Math.max(2, 6 * s); ctx.beginPath(); ctx.arc(...W(...p), Math.max(6, 16 * s), 0, Math.PI * 2); ctx.fill(); ctx.stroke(); };
    ctx.globalAlpha *= show;
    const qc = pq > 0.02 && pq < 1 ? C.acc : C.ink;
    [[q0, q1], [q1, q2], [q2, q3], [q3, q0]].forEach(([a, b]) => rod(a, b, qc)); [q0, q1, q2, q3].forEach(pin);
    // треугольник: толчок, но формы не меняет
    const pt = clamp((t - T('pushTri') - 0.35) / 1.0); const shake = Math.sin(pt * Math.PI * 6) * (1 - pt) * 6;
    const t0 = [660 + shake, 820], t1 = [1060 + shake, 820], t2 = [860 + shake, 820 - 346];
    const tc = pt > 0.02 && pt < 1 ? C.acc : C.ink;
    [[t0, t1], [t1, t2], [t2, t0]].forEach(([a, b]) => rod(a, b, tc)); [t0, t1, t2].forEach(pin);
    // стрелки толчка
    const arrow = (x, y, k) => { if (k <= 0) return; ctx.save(); ctx.globalAlpha *= k; ctx.strokeStyle = C.acc; ctx.fillStyle = C.acc; ctx.lineWidth = Math.max(3, 10 * s); const a = W(x - 150, y), b = W(x - 30, y); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); ctx.beginPath(); ctx.moveTo(b[0] + 28 * s, b[1]); ctx.lineTo(b[0] - 6 * s, b[1] - 22 * s); ctx.lineTo(b[0] - 6 * s, b[1] + 22 * s); ctx.closePath(); ctx.fill(); ctx.restore(); };
    arrow(80 + side * Math.cos(ang), 820 - side * Math.sin(ang) + 8, clamp((t - T('pushQuad')) / 0.3) * (1 - clamp((t - T('pushQuad') - 1.8) / 0.4)));
    arrow(860 + shake - 60, 820 - 346 + 8, clamp((t - T('pushTri')) / 0.3) * (1 - clamp((t - T('pushTri') - 1.6) / 0.4)));
    // подписи
    const lab = (txt, x, y, k) => { if (k <= 0) return; ctx.save(); ctx.globalAlpha *= k; ctx.fillStyle = C.ink; ctx.font = `600 ${Math.max(28, 54 * s)}px ${FONT}`; ctx.textAlign = 'center'; ctx.fillText(txt, ...W(x, y)); ctx.restore(); };
    lab('складывается', 80 + side / 2 + 60, 930, clamp((t - T('pushQuad') - 1.4) / 0.4));
    lab('держит форму', 860, 930, clamp((t - T('pushTri') - 1.3) / 0.4));
    // земля
    ctx.strokeStyle = C.aux; ctx.lineWidth = Math.max(1.5, 3 * s); ctx.beginPath(); ctx.moveTo(...W(0, 848)); ctx.lineTo(...W(1150, 848)); ctx.stroke();
  }
  rope(ctx, W, s, t, T, mode) {
    const show = clamp((t - T('show')) / 0.6); ctx.globalAlpha *= show;
    const N = 12; const u = 165; // длина отрезка между узлами
    // треугольник 3-4-5: прямой угол в P0, катеты 3 и 4
    const P0 = [150, 1010], P1 = [150 + 4 * u, 1010], P2 = [150, 1010 - 3 * u];
    const tri = (i) => { // позиция i-го узла (0…11) по периметру P0 → P1 (4) → P2 (5) → P0 (3)
      if (i <= 4) return [P0[0] + i * u, P0[1]];
      if (i <= 9) { const r = (i - 4) / 5; return [P1[0] + (P2[0] - P1[0]) * r, P1[1] + (P2[1] - P1[1]) * r]; }
      const r = (i - 9) / 3; return [P2[0], P2[1] + (P0[1] - P2[1]) * r];
    };
    const circ = (i) => { const a = -Math.PI / 2 + (i / N) * Math.PI * 2 + 0.2; const c = [480, 640], R = (N * u) / (2 * Math.PI); return [c[0] + Math.cos(a) * R, c[1] + Math.sin(a) * R]; };
    const m = ease.inOutCubic(clamp((t - T('stretch') - 0.2) / 1.4));
    const knots = Array.from({ length: N }, (_, i) => { const a = circ(i), b = tri(i); return [a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m]; });
    // верёвка
    ctx.strokeStyle = '#8A6A3E'; ctx.lineWidth = Math.max(3, 9 * s); ctx.beginPath(); knots.forEach((p, i) => (i ? ctx.lineTo(...W(...p)) : ctx.moveTo(...W(...p)))); ctx.closePath(); ctx.stroke();
    const kh = clamp((t - T('rope')) / 0.3) * (1 - clamp((t - T('rope') - 2.4) / 0.4));
    knots.forEach((p, i) => { const pop = clamp((t - T('rope') - i * 0.12) / 0.2) * kh; ctx.fillStyle = pop > 0.3 ? C.acc : C.ink; ctx.beginPath(); ctx.arc(...W(...p), Math.max(5, (13 + 6 * pop) * s), 0, Math.PI * 2); ctx.fill(); });
    // колышки в узлах 0, 4, 9 и подписи 3, 4, 5
    const peg = clamp((t - T('stretch') - 1.4) / 0.4);
    if (peg > 0) {
      ctx.save(); ctx.globalAlpha *= peg;
      [P0, P1, P2].forEach((p) => { ctx.fillStyle = C.ink; ctx.fillRect(...W(p[0] - 12, p[1] - 12), 24 * s, 24 * s); });
      ctx.fillStyle = C.ink; ctx.font = `700 ${Math.max(30, 64 * s)}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('4', ...W(P0[0] + 2 * u, P0[1] + 70)); ctx.fillText('3', ...W(P0[0] - 70, P0[1] - 1.5 * u)); ctx.fillText('5', ...W(P0[0] + 2 * u + 80, P0[1] - 1.5 * u - 70));
      ctx.restore();
    }
    // прямой угол
    const ra = clamp((t - T('right') - 0.3) / 0.5);
    if (ra > 0) {
      ctx.save(); ctx.globalAlpha *= ra; ctx.strokeStyle = C.acc; ctx.lineWidth = Math.max(3, 8 * s); const q = 70;
      ctx.beginPath(); ctx.moveTo(...W(P0[0] + q, P0[1])); ctx.lineTo(...W(P0[0] + q, P0[1] - q)); ctx.lineTo(...W(P0[0], P0[1] - q)); ctx.stroke();
      ctx.fillStyle = C.acc; ctx.font = `700 ${Math.max(32, 72 * s)}px ${FONT}`; ctx.textAlign = 'left'; ctx.fillText('90°', ...W(P0[0] + q + 20, P0[1] - q - 40)); ctx.restore();
    }
  }
}

/* ── самостоятельная работа ── */
export class Summary extends Slide {
  constructor(deck, def, idx, region, chapters) { super(deck, def, idx, region); this.chapters = chapters; this.steps = def.rows.length + 1; }
  title() { return 'Самостоятельно'; }
  section() { return 'Самостоятельная работа'; }
  build() {
    const h = this.hud; h.appendChild(el('h1', 'ttl', 'Задачи из файла'));
    const box = el('div', 'rows'); h.appendChild(box);
    this.rows = this.def.rows.map((r) => {
      const ch = this.chapters[r.ch]; const row = el('div', 'row');
      if (!r.nums.length) { row.classList.add('done'); row.appendChild(el('div', 'rn', esc(RU(ch.name)) + ' <i>— обе задачи разобраны</i>')); box.appendChild(row); return row; }
      row.appendChild(el('div', 'rn', esc(RU(ch.name))));
      row.appendChild(el('div', 'rnums', r.nums.map((n) => '<span>№' + n + '</span>').join('')));
      row.appendChild(el('div', 'rh', richHTML(RU(r.hint))));
      box.appendChild(row); return row;
    });
  }
  setStep(k, t, instant) { super.setStep(k, t); this.rowT = this.rows.map((_, i) => (i + 1 < k || instant ? -1e9 : i + 1 === k ? t : 1e9)); }
  update(t) { this.rows.forEach((r, i) => { const a = clamp((t - this.rowT[i]) / 0.4); r.style.opacity = a.toFixed(3); r.style.transform = `translateY(${((1 - ease.outCubic(a)) * 18).toFixed(1)}px)`; r.classList.toggle('cur', i + 1 === this.step); }); }
  cam() { return frame({ x: this.region.x + 1150, y: this.region.y + 160, w: 1150, h: 1180 }, ZONE.fig); }
  draw(ctx, cam, t, mode) {
    // справа — крупные номера оставшихся задач; выделяются по мере показа строк
    const R = this.region; const W = (x, y) => [(R.x + x - cam.x) * cam.s + 960, (R.y + y - cam.y) * cam.s + 540];
    const nums = []; this.def.rows.forEach((r, i) => r.nums.forEach((n) => nums.push({ n, row: i })));
    ctx.save(); ctx.textBaseline = 'alphabetic'; ctx.font = `700 ${150 * cam.s}px ${DISPLAY}`;
    nums.forEach((it, j) => {
      const col = j % 3, row = Math.floor(j / 3); const x = 1200 + col * 360, y = 420 + row * 260;
      const a = mode === 'future' ? 0.2 : clamp((t - (this.rowT ? this.rowT[it.row] : 1e9)) / 0.4);
      ctx.fillStyle = a > 0.5 ? C.ink : '#E4E4E8'; ctx.fillText(String(it.n), ...W(x, y));
      if (a > 0) { ctx.fillStyle = C.acc; ctx.globalAlpha = a; ctx.fillRect(...W(x, y + 30), 80 * cam.s * a, 10 * cam.s); ctx.globalAlpha = 1; }
    });
    ctx.restore();
  }
}
