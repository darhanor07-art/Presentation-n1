// figures.json → SVG (алдын ала қарау және анықтамалық рендерер). Deck canvas рендерері осы семантиканы қайталайды.
export const ROLE = {
  side: '#1d1b26', aux: '#6b6880', median: '#1f9d55', height: '#2563eb', bisector: '#d97706', bis: '#d97706',
  unk: '#dc2626', found: '#16a34a', c1: '#2563eb', c2: '#d97706', c3: '#16a34a', c4: '#9333ea', hl: '#f5c518',
  mark: '#1d1b26', point: '#1d1b26', vertex: '#1d1b26', value: '#1d1b26', angle: '#1d1b26', formula: '#1d1b26',
  box: '#6b6880', text: '#1d1b26', ang: '#1d1b26',
};
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
export function labelText(s, lang) { return typeof s === 'object' && s ? (s[lang] || s.kz) : s; }
function rich(s) { // m_a → m<sub>a</sub>
  return esc(s).replace(/_(\{([^}]*)\}|(.))/g, (m, a, b, c) => `<tspan baseline-shift="sub" font-size="70%">${b || c}</tspan>`);
}
export function figToSvg(fig, { lang = 'kz', visible = null, labels = {}, hl = [], width = 640 } = {}) {
  const [x0, y0, x1, y1] = fig.view; const W = x1 - x0, H = y1 - y0;
  const lw = fig.lw; const P = (p) => `${(p[0]).toFixed(3)},${(-p[1]).toFixed(3)}`;
  const vis = (e) => !visible || visible.has(e.id) || (e.g || []).some((g) => visible.has(g));
  const isHl = (e) => hl.includes(e.id) || (e.g || []).some((g) => hl.includes(g));
  const out = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0} ${-y1} ${W} ${H}" width="${width}" height="${(width * H / W).toFixed(0)}" font-family="Inter, Arial, sans-serif">`];
  const order = { fill: 0, ticks: 2, poly: 1, seg: 1, circle: 1, arc: 2, arrow: 1, dot: 3, lbl: 4 };
  const els = [...fig.els].sort((a, b) => order[a.t] - order[b.t]);
  for (const e of els) {
    if (!vis(e)) continue;
    let col = ROLE[e.role] || '#1d1b26'; const h = isHl(e); if (h && e.t !== 'fill') col = '#e11d48';
    const w = (e.role === 'aux' || e.role === 'mark' ? 0.7 : 1) * lw * (h ? 1.6 : 1);
    const dash = e.dash ? ` stroke-dasharray="${lw * 3} ${lw * 2.2}"` : '';
    if (e.t === 'seg') out.push(`<line x1="${e.a[0]}" y1="${-e.a[1]}" x2="${e.b[0]}" y2="${-e.b[1]}" stroke="${col}" stroke-width="${w}" stroke-linecap="round"${dash}/>`);
    else if (e.t === 'poly') out.push(`<${e.closed ? 'polygon' : 'polyline'} points="${e.pts.map(P).join(' ')}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linejoin="round"/>`);
    else if (e.t === 'fill') out.push(`<polygon points="${e.pts.map(P).join(' ')}" fill="${h ? '#f5c518' : ROLE[e.role] || '#f5c518'}" fill-opacity="${h ? 0.45 : 0.18}" stroke="none"/>`);
    else if (e.t === 'circle') out.push(`<circle cx="${e.c[0]}" cy="${-e.c[1]}" r="${e.r}" fill="none" stroke="${col}" stroke-width="${w}"${dash}/>`);
    else if (e.t === 'dot') out.push(`<circle cx="${e.at[0]}" cy="${-e.at[1]}" r="${e.r}" fill="${col}"/>`);
    else if (e.t === 'ticks') for (const s of e.segs) out.push(`<line x1="${s[0][0]}" y1="${-s[0][1]}" x2="${s[1][0]}" y2="${-s[1][1]}" stroke="${col}" stroke-width="${w * 0.9}" stroke-linecap="round"/>`);
    else if (e.t === 'arrow') out.push(`<line x1="${e.a[0]}" y1="${-e.a[1]}" x2="${e.b[0]}" y2="${-e.b[1]}" stroke="${col}" stroke-width="${w}"/><polygon points="${e.head.map(P).join(' ')}" fill="${col}"/>`);
    else if (e.t === 'arc') {
      for (let k = 0; k < (e.n || 1); k++) {
        const r = e.r * (1 - k * 0.14); const a = [Math.cos(e.a0) * r + e.c[0], Math.sin(e.a0) * r + e.c[1]], b = [Math.cos(e.a1) * r + e.c[0], Math.sin(e.a1) * r + e.c[1]];
        const large = e.a1 - e.a0 > Math.PI ? 1 : 0;
        out.push(`<path d="M ${a[0]} ${-a[1]} A ${r} ${r} 0 ${large} 0 ${b[0]} ${-b[1]}" fill="none" stroke="${col}" stroke-width="${w * 0.85}"/>`);
      }
    } else if (e.t === 'lbl') {
      const s = labels[e.id] ?? labelText(e.s, lang); if (s === '' || s == null) continue;
      const anchor = e.align === 'l' ? 'start' : e.align === 'r' ? 'end' : 'middle';
      const fam = e.role === 'formula' || e.role === 'text' ? 'Inter, Arial' : 'Inter, Arial';
      const wgt = e.role === 'vertex' ? 700 : e.role === 'formula' ? 600 : 600;
      out.push(`<text x="${e.at[0]}" y="${-e.at[1]}" font-size="${e.fs}" font-weight="${wgt}" fill="${col}" text-anchor="${anchor}" dominant-baseline="central" font-family="${fam}">${rich(s)}</text>`);
    }
  }
  out.push('</svg>');
  return out.join('');
}
