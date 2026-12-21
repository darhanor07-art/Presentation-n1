// Кинетический текст: слова проявляются по голосу (серый → чернила), ключевые слова подчёркиваются после «приземления»,
// токены {id:…} в момент написания подсвечивают элементы чертежа. Слово после появления не двигается.
import { clamp, ease, richHTML } from './util.js';

const RE = /\{([A-Za-z0-9_+]+):([^{}]*)\}/g;
const CH = 0.027, SP = 0.03, PAUSE = 0.13;
const isPause = (c) => /[.,:;?!—]/.test(c);

export class KLine {
  /** markup — строка с разметкой; o: {cls, onToken(tok), speed} */
  constructor(markup, o = {}) {
    this.o = o; this.words = []; this.tokens = []; this.fired = new Set();
    const el = document.createElement('div'); el.className = 'kl ' + (o.cls || ''); this.el = el;
    let t = 0; const speed = o.speed || 1;
    const addWords = (parent, text, tok) => {
      const parts = text.split(/(\s+)/);
      for (const part of parts) {
        if (!part) continue;
        if (/^\s+$/.test(part)) { parent.appendChild(document.createTextNode(' ')); t += SP / speed; continue; }
        const w = document.createElement('span'); w.className = 'w'; w.innerHTML = richHTML(part);
        parent.appendChild(w); this.words.push({ el: w, t0: t, tok });
        t += part.length * CH / speed; if (isPause(part[part.length - 1])) t += PAUSE / speed;
      }
    };
    let last = 0, m; RE.lastIndex = 0;
    while ((m = RE.exec(markup))) {
      if (m.index > last) addWords(el, markup.slice(last, m.index), null);
      const ids = m[1]; const kind = ids === 'k' ? 'k' : ids === 'q' ? 'q' : 'el';
      const span = document.createElement('span'); span.className = 'tk tk-' + kind;
      const tok = { ids: kind === 'el' ? ids.split('+') : [], kind, span, tStart: t, tEnd: 0 };
      addWords(span, m[2], tok);
      const ul = document.createElement('i'); ul.className = 'ul'; span.appendChild(ul); tok.ul = ul;
      if (kind === 'q') { const qm = document.createElement('b'); qm.className = 'qm'; qm.textContent = '?'; span.appendChild(qm); tok.qm = qm; }
      tok.tEnd = t; this.tokens.push(tok); el.appendChild(span); last = RE.lastIndex;
    }
    if (last < markup.length) addWords(el, markup.slice(last), null);
    this.writeEnd = t + 0.25;                         // конец набора
    this.end = this.writeEnd + 0.6;                   // конец подчёркиваний
    this.t0 = 1e9;
  }
  start(t0) { this.t0 = t0; this.fired.clear(); }
  /** t — абсолютное время */
  update(t) {
    const lt = t - this.t0;
    for (const w of this.words) {
      const a = clamp((lt - w.t0) / 0.16), c = clamp((lt - w.t0 - 0.05) / 0.22);
      const st = w.el.style; const op = a.toFixed(3);
      if (st.opacity !== op) st.opacity = op;
      const k = c >= 1 ? 'ink' : a > 0 ? 'grey' : '';
      if (w.k !== k) { w.k = k; w.el.classList.toggle('g', k === 'grey'); }
    }
    for (const tok of this.tokens) {
      const u = ease.outCubic(clamp((lt - tok.tEnd - 0.12) / 0.42));
      const tr = `scaleX(${u.toFixed(3)})`; if (tok.ul.style.transform !== tr) tok.ul.style.transform = tr;
      if (tok.qm) { const q = clamp((lt - tok.tEnd - 0.2) / 0.25); tok.qm.style.opacity = q.toFixed(3); tok.qm.style.transform = `scale(${(0.6 + 0.4 * ease.outBack(q)).toFixed(3)})`; }
      if (lt >= tok.tEnd && !this.fired.has(tok)) { this.fired.add(tok); this.o.onToken && this.o.onToken(tok, this.t0 + tok.tEnd); }
    }
  }
  /** токены, сработавшие до времени t (для детерминированной перемотки) */
  tokensUntil(t) { return this.tokens.filter((tok) => t - this.t0 >= tok.tEnd); }
}

/** Набор строк, которые появляются по одной (теория, итог, вопрос) */
export function lineSet(container, lines, o = {}) {
  return lines.map((m, i) => { const k = new KLine(m, { ...o, cls: (o.cls || '') + ' i' + i }); container.appendChild(k.el); return k; });
}
