import { SUBSUP, splitAtoms, protectAtoms, atomHtml } from './mathml.js';
/* Разбор разметки {id:текст} / {id#событие:текст} и кинетический текст (по таймлайну, детерминированно). */
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const outQuart = (t) => 1 - Math.pow(1 - t, 4);
const outCubic = (t) => 1 - Math.pow(1 - t, 3);
const outBack = (t) => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };

const RE = /\{([a-z0-9]+)(?:#([a-z0-9_]+))?:([^}]*)\}/g;
export function parse(markup) {
  const segs = []; let last = 0, m; RE.lastIndex = 0;
  while ((m = RE.exec(markup))) {
    if (m.index > last) segs.push({ t: 'text', s: markup.slice(last, m.index) });
    segs.push({ t: 'tok', id: m[1], ev: m[2] || null, s: m[3] });
    last = m.index + m[0].length;
  }
  if (last < markup.length) segs.push({ t: 'text', s: markup.slice(last) });
  return segs;
}
export const plain = (markup) => parse(markup).map((s) => s.s).join('');
export function tokens(markup) { return parse(markup).filter((s) => s.t === 'tok'); }

const nb = (s) => s.replace(/(\d) (?=[\u0430-\u04FFa-zA-Z%°²])/g, '$1 ').replace(/ ([—–]) /g, ' $1 ');
function units(part) {
  const out = [];
  for (const p of splitAtoms(part)) { if (p.t === 'text') { for (const ch of p.s) out.push({ ch }); } else out.push({ html: atomHtml(p.name, p.body) }); }
  return out;
}
function mkChar(u) {
  const c = document.createElement('span'); c.className = 'c';
  if (u.html) { c.innerHTML = u.html; c.classList.add('at'); } else if (SUBSUP[u.ch]) c.innerHTML = SUBSUP[u.ch]; else c.textContent = u.ch;
  return c;
}
const PAUSE = new Set(['.', ',', ':', ';', '?', '—', '!']);

const smooth = (x) => x * x * (3 - 2 * x);
const mixCh = (a, b, t) => Math.round(a + (b - a) * t);

export class KText {
  /** el — контейнер; opts: {colorOf(id)->hex|null, dir:'up'|'left', onToken(tok), cls} */
  constructor(el, markup, opts = {}) {
    this.el = el; this.opts = opts; this.chars = []; this.toks = []; this.words = [];
    const dir = opts.dir || 'up'; this.dir = dir;
    let tm = 0; const STEP = 0.025, SP = 0.012;
    const occ = {};
    let prevTok = null;
    for (const seg of parse(markup)) {
      let host = el, tok = null;
      if (seg.t === 'tok') {
        const kind = seg.id === 'k' ? 'k' : seg.id === 'q' ? 'q' : seg.id === 'n' ? 'n' : seg.id === 'f' ? 'f' : 'side';
        const color = kind === 'k' ? '#FFE14D' : kind === 'n' ? '#FF9F43' : kind === 'side' ? (opts.colorOf ? opts.colorOf(seg.id) : '#FFB020') : '#ffffff';
        const span = document.createElement('span');
        span.className = 'tk tk-' + kind;
        span.style.setProperty('--c', color);
        el.appendChild(span);
        occ[seg.id] = (occ[seg.id] || 0) + 1;
        tok = { id: seg.id, ev: seg.ev, kind, color, el: span, idx: occ[seg.id] - 1, words: [], pn: [], first: this.chars.length, fired: false, mk: null };
        host = span;
      }
      const text = protectAtoms(nb(seg.s));
      const parts = text.split(/( +)/);
      let first = true;
      for (const part of parts) {
        if (!part) continue;
        if (first && !tok && prevTok && part[0] !== ' ') {
          // пунктуация сразу после токена приклеивается к его последнему слову (без подсветки)
          const pn = document.createElement('span'); pn.className = 'pn'; prevTok.words[prevTok.words.length - 1].appendChild(pn);
          for (const u of units(part)) {
            const c = mkChar(u); pn.appendChild(c);
            this.chars.push({ el: c, t0: tm, p: -1 }); tm += STEP + (PAUSE.has(u.ch) ? 0.14 : 0);
          }
          prevTok.pn.push(pn); first = false; continue;
        }
        first = false;
        if (part[0] === ' ') {
          const tn = document.createTextNode(' '); host.appendChild(tn);
          tm += SP * part.length; continue;
        }
        const w = document.createElement('span'); w.className = 'w'; host.appendChild(w);
        for (const u of units(part)) {
          const c = mkChar(u); w.appendChild(c);
          this.chars.push({ el: c, t0: tm, p: -1 });
          tm += STEP * (u.html ? 2.5 : 1) + (PAUSE.has(u.ch) ? 0.14 : 0);
        }
        if (tok) tok.words.push(w);
        this.words.push(w);
      }
      if (tok) {
        tok.last = this.chars.length - 1;
        tok.tTok = this.chars[tok.last].t0 + 0.32;
        if (tok.kind === 'q') {
          const qm = document.createElement('span'); qm.className = 'qm'; qm.textContent = '?'; (tok.words.length ? tok.words[tok.words.length - 1] : host).appendChild(qm); tok.qm = qm;
        }
        if (tok.kind !== 'f') {
          const mk = document.createElement('span'); mk.className = tok.kind === 'q' ? 'qu' : 'mk'; host.insertBefore(mk, host.firstChild); tok.mk = mk;
        }
        this.toks.push(tok);
      }
      prevTok = tok;
    }
    this.writeEnd = this.chars.length ? this.chars[this.chars.length - 1].t0 + 0.3 : 0;
    this.end = Math.max(this.writeEnd + 0.8, ...this.toks.map((k) => k.tTok + 1.0));
    this.cur = 0;           // индекс первого незавершённого символа
    this.caret = null;
  }

  /** после вставки в DOM и выбора шрифта: определить многострочные токены и позиции каретки */
  layout() {
    for (const k of this.toks) {
      const tops = new Set(k.words.map((w) => w.offsetTop));
      k.multi = tops.size > 1;
      const pw = k.pn.reduce((a, e) => a + e.offsetWidth, 0);
      if (k.mk && pw) k.mk.style.right = `calc(-0.1em + ${pw}px)`;
      k.el.classList.toggle('multi', k.multi);
      k.mkProgress = -1;
    }
    this.pos = this.chars.map((c) => ({ x: c.el.offsetLeft + c.el.offsetWidth, y: c.el.offsetTop, h: c.el.offsetHeight }));
  }

  reset() {
    this.cur = 0;
    for (const c of this.chars) { c.p = -1; c.el.style.opacity = '0'; c.el.style.transform = ''; }
    for (const k of this.toks) { k.fired = false; this._tok(k, -1); }
    if (this.caret) this.caret.style.opacity = '0';
  }

  _char(c, t) {
    const p = outQuart(clamp((t - c.t0) / 0.8));
    if (p === c.p) return;
    c.p = p;
    const s = c.el.style;
    if (p >= 1) { s.opacity = '1'; s.transform = 'none'; return; }
    s.opacity = String(Math.min(1, p * 2.2));
    s.transform = this.dir === 'left'
      ? `translateX(${(-(1 - p) * 0.45).toFixed(3)}em)`
      : `translateY(${((1 - p) * 0.6).toFixed(3)}em) scaleY(${(1 + 0.45 * (1 - p)).toFixed(3)})`;
  }

  _tok(k, t) {
    const dt = t - k.tTok;
    const pm = dt <= 0 ? 0 : outCubic(clamp(dt / 0.5));
    if (k.kind === 'f') return;
    if (k.kind === 'q') {
      if (k.pm !== pm) {
        k.pm = pm;
        if (k.multi) { k.el.style.setProperty('--pm', (pm * 100).toFixed(1) + '%'); }
        else k.mk.style.transform = `scaleX(${pm.toFixed(3)})`;
        k.el.style.fontWeight = pm > 0 ? '800' : '';
      }
      const qp = dt <= 0.4 ? 0 : clamp((dt - 0.4) / 0.45);
      if (k.qp !== qp) { k.qp = qp; const q = outBack(qp); k.qm.style.transform = `scale(${q.toFixed(3)})`; k.qm.style.opacity = qp > 0 ? '1' : '0'; }
      return;
    }
    if (k.pm !== pm) {
      k.pm = pm;
      if (k.multi) k.el.style.setProperty('--pm', (pm * 100).toFixed(1) + '%');
      else k.mk.style.transform = `rotate(-1.2deg) scaleX(${pm.toFixed(3)})`;
      // The words never move once written: only the marker is drawn under them, and their colour turns
      // dark (for contrast on the marker) smoothly while the marker covers them.
      const c = smooth(clamp((pm - 0.45) / 0.4));
      const col = c <= 0 ? '' : c >= 1 ? '#10131A' : `rgb(${mixCh(243, 16, c)},${mixCh(246, 19, c)},${mixCh(251, 26, c)})`;
      if (k.col !== col) { k.col = col; k.el.style.color = col; }
    }
  }

  /** t — секунды от начала письма (может быть отрицательным) */
  update(t) {
    const ch = this.chars;
    let i = this.cur;
    for (; i < ch.length; i++) {
      const c = ch[i];
      if (c.t0 > t) break;
    }
    // активные: от this.cur до i
    for (let j = this.cur; j < i; j++) this._char(ch[j], t);
    while (this.cur < ch.length && ch[this.cur].p >= 1) this.cur++;
    // каретка
    this.revealY = i > 0 && this.pos ? this.pos[i - 1].y + this.pos[i - 1].h : 0;
    if (this.caret && this.pos) {
      const lastI = i - 1;
      if (lastI >= 0 && t < this.writeEnd + 0.6) {
        const p = this.pos[lastI];
        this.caret.style.opacity = '1';
        this.caret.style.transform = `translate(${p.x}px,${p.y}px)`;
        this.caret.style.height = p.h + 'px';
      } else this.caret.style.opacity = '0';
    }
    for (const k of this.toks) {
      if (t >= k.tTok) {
        if (!k.fired) { k.fired = true; this._tok(k, t); if (this.opts.onToken) this.opts.onToken(k); }
        else if (t < k.tTok + 1.2 || k.pm !== 1 || (k.kind === 'q' && k.qp !== 1)) this._tok(k, t);
      } else if (k.pm !== 0 && k.pm !== undefined) this._tok(k, t);
    }
  }
}
