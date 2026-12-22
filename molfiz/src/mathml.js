/* Разметка формул: unicode-индексы → <sub>/<sup>, вложенные атомы ‹fr:a|b› (дробь), ‹sf:a|b› (корень из дроби),
   ‹sq:x› (корень), ‹ov:x› (черта сверху — орташа мән), ‹sb:x›, ‹sp:x›.
   Один и тот же HTML используется в кинетическом тексте, подписях, чертеже и карточках формул. */
const SUB = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9', 'ₐ': 'A' };
const SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '−' };
export const SUBSUP = {};
for (const k in SUB) SUBSUP[k] = '<sub>' + SUB[k] + '</sub>';
for (const k in SUP) SUBSUP[k] = '<sup>' + SUP[k] + '</sup>';
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

/** обычный текст (без атомов) → HTML: экранирование + индексы (подряд идущие индексы объединяются) */
export function textHtml(s) {
  let out = '', i = 0; const a = [...esc(s)];
  while (i < a.length) {
    const c = a[i];
    if (SUP[c]) { let t = ''; while (i < a.length && SUP[a[i]]) t += SUP[a[i++]]; out += '<sup>' + t + '</sup>'; continue; }
    if (SUB[c]) { let t = ''; while (i < a.length && SUB[a[i]]) t += SUB[a[i++]]; out += '<sub>' + t + '</sub>'; continue; }
    out += c; i++;
  }
  return out;
}

/** разбор на куски текст/атом с учётом вложенности */
export function splitAtoms(s) {
  const out = []; let i = 0, last = 0;
  while (i < s.length) {
    if (s[i] === '‹') {
      const m = /^‹([a-z]+):/.exec(s.slice(i));
      if (m) {
        let d = 1, j = i + m[0].length;
        while (j < s.length && d > 0) { if (s[j] === '‹') d++; else if (s[j] === '›') d--; j++; }
        if (i > last) out.push({ t: 'text', s: s.slice(last, i) });
        out.push({ t: 'atom', name: m[1], body: s.slice(i + m[0].length, j - 1) });
        last = i = j; continue;
      }
    }
    i++;
  }
  if (last < s.length) out.push({ t: 'text', s: s.slice(last) });
  return out;
}
/** пробелы внутри атомов → \u0001, чтобы атом не разрывался при делении на слова */
export function protectAtoms(s) {
  return splitAtoms(s).map((p) => (p.t === 'text' ? p.s : rebuild(p).replace(/ /g, '\u0001'))).join('');
}
const rebuild = (p) => '‹' + p.name + ':' + p.body + '›';
const splitTop = (b) => { let d = 0; for (let i = 0; i < b.length; i++) { if (b[i] === '‹') d++; else if (b[i] === '›') d--; else if (b[i] === '|' && d === 0) return [b.slice(0, i), b.slice(i + 1)]; } return [b, '']; };

export function atomHtml(name, body) {
  body = body.replace(/\u0001/g, ' ');
  if (name === 'fr') { const [a, b] = splitTop(body); return `<span class="fr"><span class="fn">${mh(a)}</span><span class="fd">${mh(b)}</span></span>`; }
  const rad = (inner) => `<span class="sq"><svg class="rs" viewBox="0 0 10 20" preserveAspectRatio="none"><path d="M0.6 12.5 L2.6 10.6 L5.2 18.4 L9.6 1" fill="none" stroke="currentColor" stroke-width="1.7" vector-effect="non-scaling-stroke" stroke-linejoin="miter"/></svg><span class="rc">${inner}</span></span>`;
  if (name === 'sf') return rad(atomHtml('fr', body));
  if (name === 'sq') return rad(mh(body));
  if (name === 'ov') return `<span class="ov">${mh(body)}</span>`;
  if (name === 'sb') return `<sub>${mh(body)}</sub>`;
  if (name === 'sp') return `<sup>${mh(body)}</sup>`;
  return mh(body);
}
/** полная строка с атомами → HTML */
export function mh(s) {
  return splitAtoms(s).map((p) => (p.t === 'text' ? textHtml(p.s).replace(/(\d) (?=[\u0430-\u04FFa-zA-Z%°])/g, '$1\u00a0') : atomHtml(p.name, p.body))).join('');
}
/** видимый текст без разметки (для проверок) */
export function plainMath(s) {
  return splitAtoms(s).map((p) => {
    if (p.t === 'text') return p.s;
    if (p.name === 'fr' || p.name === 'sf') { const [a, b] = splitTop(p.body); return (p.name === 'sf' ? '√(' : '(') + plainMath(a) + '/' + plainMath(b) + ')'; }
    if (p.name === 'sq') return '√(' + plainMath(p.body) + ')';
    return plainMath(p.body);
  }).join('');
}
