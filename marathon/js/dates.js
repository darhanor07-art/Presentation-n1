// Жергілікті күн көмекшілері. "Бүгін" ешқашан toISOString арқылы алынбайды.

export const MONTHS_KK = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'];
export const WEEKDAYS_KK = ['дүйсенбі', 'сейсенбі', 'сәрсенбі', 'бейсенбі', 'жұма', 'сенбі', 'жексенбі'];
export const WEEKDAYS_SHORT = ['Дс', 'Сс', 'Ср', 'Бс', 'Жм', 'Сб', 'Жк'];

const p2 = (n) => String(n).padStart(2, '0');

/** Date-only 'YYYY-MM-DD' -> local Date (noon, DST-safe). */
export function parse(key) {
  const [y, m, d] = String(key).split('-').map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

/** Date -> local 'YYYY-MM-DD'. */
export function fmt(date) {
  return `${date.getFullYear()}-${p2(date.getMonth() + 1)}-${p2(date.getDate())}`;
}

export function isKey(s) {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && fmt(parse(s)) === s;
}

/** @param {string} key @param {number} n */
export function addDays(key, n) {
  const d = parse(key);
  d.setDate(d.getDate() + n);
  return fmt(d);
}

/** Whole days from a to b (b - a). */
export function diffDays(a, b) {
  return Math.round((parse(b).getTime() - parse(a).getTime()) / 864e5);
}

/** Number of days in [a, b], 0 if b < a. */
export function daysInclusive(a, b) {
  return Math.max(0, diffDays(a, b) + 1);
}

/** Local "today"; tests may set globalThis.__MARATHON_TODAY. */
export function todayKey() {
  if (globalThis.__MARATHON_TODAY) return globalThis.__MARATHON_TODAY;
  return fmt(new Date());
}

/** 0 = Monday ... 6 = Sunday. */
export function weekday(key) {
  return (parse(key).getDay() + 6) % 7;
}

export function kkDay(key) {
  const d = parse(key);
  return `${d.getDate()} ${MONTHS_KK[d.getMonth()]}`;
}

/** "20 желтоқсан, жексенбі" */
export function kkDate(key) {
  return `${kkDay(key)}, ${WEEKDAYS_KK[weekday(key)]}`;
}

export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const clampKey = (key, a, b) => (key < a ? a : key > b ? b : key);
