// Общие помощники: числа, сглаживание, разметка текста.
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const ease = {
  linear: (t) => t,
  inQuad: (t) => t * t,
  outQuad: (t) => 1 - (1 - t) * (1 - t),
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outExpo: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  outQuart: (t) => 1 - Math.pow(1 - t, 4),
  inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  outBack: (t) => { const c1 = 1.4, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
};
export const prog = (t, t0, dur) => clamp((t - t0) / dur);

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// m_a, h_AC, P_max, l_{a} → нижний индекс (HTML)
export const richHTML = (s) => esc(s).replace(/([A-Za-zА-Яа-я])_(\{([^}]*)\}|([A-Za-z0-9А-Яа-я]+))/g, (m, b, _x, br, w) => `${b}<sub>${br || w}</sub>`);
// разбор подписи для canvas: [{t:'m', sub:false},{t:'a', sub:true}]
export function richRuns(s) {
  const out = []; const re = /([A-Za-zА-Яа-я])_(\{([^}]*)\}|([A-Za-z0-9А-Яа-я]+))/g; let last = 0, m;
  while ((m = re.exec(s))) {
    if (m.index + 1 > last) out.push({ t: s.slice(last, m.index + 1), sub: false });
    out.push({ t: m[3] || m[4], sub: true }); last = re.lastIndex;
  }
  if (last < s.length) out.push({ t: s.slice(last), sub: false });
  return out;
}
export const L = (v, lang = 'ru') => (v == null ? '' : typeof v === 'object' ? (v[lang] ?? v.ru ?? v.kz ?? v.m ?? '') : v);
