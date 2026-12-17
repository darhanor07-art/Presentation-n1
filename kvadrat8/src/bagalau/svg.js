// Таза функциялар (DOM жоқ): D белгісін көрсететін шағын координаталық жазықтық.
// level: 'pos' (D > 0) | 'zero' (D = 0) | 'neg' (D < 0)
const GRID = '#E4DAF5', GRID5 = '#CDBBEF', AXIS = '#4A3A80';

export function parabolaSVG(level, { w = 360, h = 190, color = '#2FBF71', animate = false } = {}) {
  const cx = w / 2, ay = h * 0.68, top = h * 0.07;
  const vy = level === 'pos' ? ay + h * 0.2 : level === 'zero' ? ay : ay - h * 0.25;
  const k = (vy - top) / Math.pow(w * 0.4, 2);
  const f = (n) => Math.round(n * 10) / 10;
  let grid = '';
  const step = h / 9.5;
  for (let x = cx % step, i = 0; x <= w; x += step, i++) grid += `<line x1="${f(x)}" y1="0" x2="${f(x)}" y2="${h}" stroke="${GRID}" stroke-width="1.4"/>`;
  for (let y = ay % step; y <= h; y += step) grid += `<line x1="0" y1="${f(y)}" x2="${w}" y2="${f(y)}" stroke="${GRID}" stroke-width="1.4"/>`;
  let d = '';
  const N = 56;
  for (let i = 0; i <= N; i++) {
    const x = cx - w * 0.4 + (w * 0.8 * i) / N;
    const y = vy - k * (x - cx) * (x - cx);
    d += (i ? 'L' : 'M') + f(x) + ' ' + f(y);
  }
  const roots = level === 'pos' ? [cx - w * 0.2, cx + w * 0.2] : level === 'zero' ? [cx] : [];
  const cls = (c) => (animate ? ` class="${c}"` : '');
  let dots = '';
  const halo = 'stroke="#fff" stroke-width="5" stroke-linejoin="round" paint-order="stroke"';
  const sub = (n) => `<tspan font-size="13" dy="4">${n}</tspan>`;
  roots.forEach((x, i) => {
    dots += `<circle${cls('bg-rootglow')} cx="${f(x)}" cy="${f(ay)}" r="17" fill="${color}" opacity=".28"/>`;
    dots += `<circle cx="${f(x)}" cy="${f(ay)}" r="8.5" fill="${color}" stroke="#fff" stroke-width="3.2"/>`;
    if (level === 'pos') {
      const lx = x + (i ? 26 : -26);
      dots += `<text x="${f(lx)}" y="${f(ay + 34)}" text-anchor="middle" font-family="Inter,sans-serif" font-weight="800" font-size="21" fill="${color}" ${halo}>x${sub(i + 1)}</text>`;
    }
  });
  if (level === 'zero') dots += `<text x="${f(cx + 16)}" y="${f(ay + 36)}" text-anchor="start" font-family="Inter,sans-serif" font-weight="800" font-size="21" fill="#B07A0A" ${halo}>x${sub(1)} = x${sub(2)}</text>`;
  const chalk = animate ? ' pathLength="1" class="bg-chalk"' : '';
  const chalk2 = animate ? ' pathLength="1" class="bg-chalk bg-chalk2"' : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="100%" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${level}">`
    + `<rect width="${w}" height="${h}" rx="18" fill="#FFFFFF" stroke="#E4DAF5" stroke-width="3"/>`
    + grid
    + `<line x1="6" y1="${f(ay)}" x2="${w - 10}" y2="${f(ay)}" stroke="${AXIS}" stroke-width="3" stroke-linecap="round"/>`
    + `<line x1="${f(cx)}" y1="${h - 4}" x2="${f(cx)}" y2="10" stroke="${AXIS}" stroke-width="3" stroke-linecap="round"/>`
    + `<path d="M${w - 4} ${f(ay)} l-11 -6 l0 12 z" fill="${AXIS}"/><path d="M${f(cx)} 3 l-6 11 l12 0 z" fill="${AXIS}"/>`
    + `<text x="${w - 18}" y="${f(ay - 12)}" text-anchor="end" font-family="Inter,sans-serif" font-weight="700" font-size="16" fill="${AXIS}">x</text>`
    + `<text x="${f(cx + 14)}" y="22" font-family="Inter,sans-serif" font-weight="700" font-size="16" fill="${AXIS}">y</text>`
    + `<path${chalk2} d="${d}" fill="none" stroke="${color}" stroke-opacity=".35" stroke-width="11" stroke-linecap="round" stroke-linejoin="round"/>`
    + `<path${chalk} d="${d}" fill="none" stroke="${color}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`
    + dots
    + `</svg>`;
}

// кішкентай белгішелер (таза SVG жолдары)
export const ICON = {
  parabola: (c = '#6B4BD8') => `<svg viewBox="0 0 64 64" width="100%" height="100%"><rect x="3" y="3" width="58" height="58" rx="16" fill="#fff" stroke="${c}" stroke-width="4"/><path d="M12 14 Q32 70 52 14" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"/><line x1="8" y1="38" x2="56" y2="38" stroke="#4A3A80" stroke-width="3" stroke-linecap="round"/><circle cx="22.5" cy="38" r="4.5" fill="#2FBF71" stroke="#fff" stroke-width="2"/><circle cx="41.5" cy="38" r="4.5" fill="#2FBF71" stroke="#fff" stroke-width="2"/></svg>`,
  check: `<svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  close: `<svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M5 5l14 14M19 5L5 19" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round"/></svg>`,
  gear: `<svg viewBox="0 0 24 24" width="100%" height="100%"><path fill="currentColor" d="M19.4 13a7.6 7.6 0 000-2l2-1.6a.5.5 0 00.1-.6l-1.9-3.3a.5.5 0 00-.6-.2l-2.4 1a7 7 0 00-1.7-1l-.4-2.5a.5.5 0 00-.5-.4h-3.8a.5.5 0 00-.5.4l-.4 2.5a7 7 0 00-1.7 1l-2.4-1a.5.5 0 00-.6.2L2.5 8.8a.5.5 0 00.1.6l2 1.6a7.6 7.6 0 000 2l-2 1.6a.5.5 0 00-.1.6l1.9 3.3c.1.2.4.3.6.2l2.4-1c.5.4 1.1.7 1.7 1l.4 2.5c0 .2.3.4.5.4h3.8c.2 0 .5-.2.5-.4l.4-2.5c.6-.3 1.2-.6 1.7-1l2.4 1c.2.1.5 0 .6-.2l1.9-3.3a.5.5 0 00-.1-.6zM12 15.5A3.5 3.5 0 1112 8.5a3.5 3.5 0 010 7z"/></svg>`,
  undo: `<svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M9 7H4v5M4.5 11.5A8 8 0 1112 20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  trash: `<svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v6M14 11v6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  full: `<svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  chart: `<svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M4 20V10M10 20V4M16 20v-8M22 20H2" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>`,
  sound: `<svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M15.5 9a4 4 0 010 6M18 6.5a8 8 0 010 11" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`,
  mute: `<svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  planet: `<svg viewBox="0 0 24 24" width="100%" height="100%"><circle cx="12" cy="12" r="5.5" fill="currentColor"/><ellipse cx="12" cy="12" rx="10.5" ry="3.6" transform="rotate(-20 12 12)" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>`,
  print: `<svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M7 9V3.5h10V9M7 17H4V9h16v8h-3M7 14h10v6.5H7z" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round"/></svg>`,
  skip: `<svg viewBox="0 0 24 24" width="100%" height="100%"><path d="M5 5l7 7-7 7M13 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
};

export const D_LEVELS = {
  pos: { lab: 'D > 0', color: '#2FBF71', dark: '#1E8F52', cap: 'Екі түбір де табылды! Бәрін түсіндім.' },
  zero: { lab: 'D = 0', color: '#F5B83D', dark: '#B07A0A', cap: 'Бір түбір: түсіндім, бірақ сұрағым бар.' },
  neg: { lab: 'D < 0', color: '#F0545C', dark: '#B83A42', cap: 'Түбір жоқ: әлі түсінбедім, көмек керек.' },
};
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function wrap(text, max) {
  const out = []; let cur = '';
  for (const w of text.split(' ')) { if (cur && (cur + ' ' + w).length > max) { out.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; }
  if (cur) out.push(cur);
  return out;
}
// Басып шығару үшін D-шкала карточкасы (таза SVG жол): таңба, парабола, жазу, бос стикер аймағы.
export function dCardSVG(level, { w = 600, h = 780 } = {}) {
  const L = D_LEVELS[level], band = h * 0.13, pad = w * 0.05;
  const pw = w - pad * 2, ph = pw * (190 / 360), py = band + pad * 0.7;
  const fs = Math.round(w * 0.05), lines = wrap(L.cap, Math.round(pw / (fs * 0.56)));
  const ty = py + ph + fs * 1.5, jy = ty + lines.length * fs * 1.3 + fs * 0.2, jh = h - jy - pad;
  const inner = parabolaSVG(level, { w: 360, h: 190, color: L.color, animate: false }).replace('<svg ', `<svg x="${pad}" y="${py}" width="${pw}" height="${ph}" `).replace('width="100%" ', '');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">`
    + `<rect x="3" y="3" width="${w - 6}" height="${h - 6}" rx="${w * 0.06}" fill="#FFF9EE" stroke="${L.color}" stroke-width="6"/>`
    + `<path d="M3 ${band} V${3 + w * 0.06} Q3 3 ${3 + w * 0.06} 3 H${w - 3 - w * 0.06} Q${w - 3} 3 ${w - 3} ${3 + w * 0.06} V${band} Z" fill="${L.color}"/>`
    + `<text x="${w * 0.07}" y="${band * 0.7}" font-family="JetBrains Mono,monospace" font-weight="700" font-size="${band * 0.58}" fill="#fff">${esc(L.lab)}</text>`
    + inner
    + lines.map((l, i) => `<text x="${w / 2}" y="${f1(ty + i * fs * 1.3)}" text-anchor="middle" font-family="Inter,sans-serif" font-weight="700" font-size="${fs}" fill="#2B1B5E">${esc(l)}</text>`).join('')
    + `<rect x="${pad}" y="${f1(jy)}" width="${pw}" height="${f1(jh)}" rx="${w * 0.045}" fill="${L.color}" fill-opacity=".1" stroke="${L.color}" stroke-width="4" stroke-dasharray="14 10"/>`
    + `</svg>`;
}
const f1 = (n) => Math.round(n * 10) / 10;
