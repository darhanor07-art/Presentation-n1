// Айдың күн жолағы (шағын жылу картасы). Мәтіндер қолданушы деректерінен келмейді.

const GOLD = '226,181,83';
const COLS = 15;

/**
 * Айдың күндері: cells = [{key, score|null, future, today, selected, label}].
 * Өлшем контейнердің clientWidth-іне қарай салынады; өзгергенде қайта салынады.
 */
export function createDayStrip(el, onPick) {
  let last = null;
  let lastW = 0;

  function draw(data) {
    last = data;
    const w = el.clientWidth || 320;
    lastW = w;
    const gap = 4;
    const cell = Math.max(14, Math.min(28, Math.floor((w - gap * (COLS - 1)) / COLS)));
    const step = cell + gap;
    const rows = Math.max(1, Math.ceil(data.length / COLS));
    const W = COLS * step - gap;
    const H = rows * step - gap;
    let s = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="group" aria-label="Күндер">`;
    data.forEach((c, i) => {
      const x = (i % COLS) * step;
      const y = Math.floor(i / COLS) * step;
      const a = c.score == null ? 0 : 0.2 + 0.8 * Math.min(1, Math.max(0, c.score));
      const fill = c.score == null ? 'rgba(240,220,180,.07)' : `rgba(${GOLD},${a.toFixed(2)})`;
      const cls = 'hm-c' + (c.future ? ' fut' : '') + (c.today ? ' today' : '') + (c.selected ? ' sel' : '');
      const pct = c.score == null ? 'жазба жоқ' : Math.round(c.score * 100) + '%';
      s += `<rect class="${cls}" data-key="${c.key}" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="5" style="fill:${fill}" tabindex="0" role="button" aria-label="${c.label}, ${pct}"><title>${c.label} · ${pct}</title></rect>`;
    });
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
      if (last && el.clientWidth > 0 && Math.abs(el.clientWidth - lastW) > 2) draw(last);
    }).observe(el);
  }
  return { draw };
}
