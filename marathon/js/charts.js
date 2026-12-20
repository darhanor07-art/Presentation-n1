// SVG жылу картасы және норма жолақтары. Мәтіндер қолданушы деректерінен келмейді, бірақ санды escape етеміз.
import { WEEKDAYS_SHORT } from './dates.js';

const GOLD = '226,181,83';

/**
 * Жылу картасы. cells: [{key, score|null, future, today, selected, col, row, monthStart:label|null, label}]
 * Өлшем контейнердің clientWidth-іне қарай салынады; өзгергенде қайта салынады.
 */
export function createHeatmap(el, onPick) {
  let last = null;
  let lastW = 0;

  function draw(data) {
    last = data;
    const w = el.clientWidth || 320;
    lastW = w;
    const cols = Math.max(...data.map((c) => c.col)) + 1;
    const padL = 24;
    const padT = 20;
    const gap = 3;
    const cell = Math.max(14, Math.min(34, Math.floor((w - padL - 2) / cols) - gap));
    const step = cell + gap;
    const H = padT + 7 * step;
    let s = `<svg width="${padL + cols * step}" height="${H}" viewBox="0 0 ${padL + cols * step} ${H}" role="group" aria-label="Күндер картасы">`;
    for (const r of [0, 2, 4, 6]) {
      s += `<text x="0" y="${padT + r * step + cell * 0.7}" class="hm-wd">${WEEKDAYS_SHORT[r]}</text>`;
    }
    for (const c of data) {
      const x = padL + c.col * step;
      const y = padT + c.row * step;
      const a = c.score == null ? 0 : 0.18 + 0.82 * Math.min(1, Math.max(0, c.score));
      const fill = c.score == null ? 'rgba(240,220,180,.06)' : `rgba(${GOLD},${a.toFixed(2)})`;
      const cls = 'hm-c' + (c.future ? ' fut' : '') + (c.today ? ' today' : '') + (c.selected ? ' sel' : '');
      const pct = c.score == null ? 'жазба жоқ' : Math.round(c.score * 100) + '%';
      s += `<rect class="${cls}" data-key="${c.key}" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="4" style="fill:${fill}" tabindex="0" role="button" aria-label="${c.label}, ${pct}"><title>${c.label} · ${pct}</title></rect>`;
      if (c.monthStart) {
        s += `<text x="${x}" y="12" class="hm-m">${c.monthStart}</text>`;
        s += `<line class="hm-b" x1="${x - gap / 2}" y1="${y - 3}" x2="${x - gap / 2}" y2="${y + cell + 3}"/>`;
      }
    }
    s += '</svg>';
    el.innerHTML = s;
  }

  el.addEventListener('click', (e) => {
    const r = e.target.closest && e.target.closest('rect[data-key]');
    if (r) onPick(r.getAttribute('data-key'));
  });
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const r = e.target.closest && e.target.closest('rect[data-key]');
    if (r) { e.preventDefault(); onPick(r.getAttribute('data-key')); }
  });
  if (typeof ResizeObserver !== 'undefined') {
    new ResizeObserver(() => {
      if (last && Math.abs(el.clientWidth - lastW) > 2) draw(last);
    }).observe(el);
  }
  return { draw };
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** rows: [{label, pct, bars:[{label, frac|null}]}] -> HTML жолы. */
export function normBarsHTML(rows) {
  return rows
    .map((r) => {
      const bars = r.bars
        .map((b) =>
          b.frac == null
            ? `<span class="nb-track na" title="${esc(b.label)}: жоқ"></span>`
            : `<span class="nb-track" title="${esc(b.label)}: ${Math.round(b.frac * 100)}%"><i style="transform:scaleX(${Math.max(0, Math.min(1, b.frac)).toFixed(3)})"></i></span>`
        )
        .join('');
      return `<li class="nb"><span class="nb-name">${esc(r.label)}</span><span class="nb-bars">${bars}</span><span class="nb-pct">${Math.round(r.pct * 100)}%</span></li>`;
    })
    .join('');
}
