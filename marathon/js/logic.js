// Таза логика (DOM жоқ). Күндер — жергілікті 'YYYY-MM-DD' жолдары.
import { NORMS, PARTS, MONTH_ORDER, DEFAULT_MONTHS, JUZ30, MONTH_PRIZE, YFK_TARGET } from './data.js';
import { addDays, daysInclusive, diffDays, clamp } from './dates.js';

/**
 * @typedef {{id:string,label:string,start:string,end:string,windowEnd:string}} Month
 * @typedef {Record<string, Record<string, number>>} Days  'YYYY-MM-DD' -> { normId: number }
 * @typedef {{days:Days, settings?:{months?:object}, memo?:object}} State
 */

/** Баптаулардан ай тізімін құрады (әдепкі мәндермен толықтырады). @returns {Month[]} */
export function getMonths(settings) {
  const s = (settings && settings.months) || {};
  return MONTH_ORDER.map((id) => {
    const d = DEFAULT_MONTHS[id];
    const u = s[id] || {};
    const start = u.start || d.start;
    const end = u.end || d.end;
    const windowEnd = id === 'ramadan' ? u.windowEnd || d.windowEnd : end;
    return { id, label: d.label, start, end, windowEnd };
  });
}

/** Ай мерзімдерін тексереді. @returns {string|null} қате мәтіні немесе null */
export function validateMonths(months) {
  const [r, s, m] = months;
  if (r.start > r.end) return 'Ережеп басталуы аяқталуынан кеш болмауы керек';
  if (addDays(r.end, 1) !== s.start) return 'Шағбан Ережептен кейінгі күннен басталуы керек';
  if (s.start > s.end) return 'Шағбан мерзімі қате';
  if (addDays(s.end, 1) !== m.start) return 'Рамазан Шағбаннан кейінгі күннен басталуы керек';
  if (m.start > m.end) return 'Рамазан мерзімі қате';
  if (m.windowEnd < m.end) return 'Марафонның соңғы күні Рамазан аяқталған күннен ерте болмауы керек';
  return null;
}

/** Күн қай айдың [start, windowEnd] аралығына кіреді. */
export function monthOf(key, months) {
  return months.find((m) => key >= m.start && key <= m.windowEnd) || null;
}

/** Бүгінге сәйкес ай: ішінде болса сол, марафонға дейін — біріншісі, кейін — соңғысы. */
export function currentMonth(today, months) {
  return monthOf(today, months) || (today < months[0].start ? months[0] : months[months.length - 1]);
}

export function marathonRange(months) {
  return { start: months[0].start, end: months[months.length - 1].windowEnd };
}

/** Айлық норма (null — бұл айда норма жоқ). Рамазанда ораза/тарауих = Рамазан күндері. */
export function target(norm, month) {
  const t = norm.targets[month.id];
  if (t == null) return null;
  if (t === 'days') return daysInclusive(month.start, month.end);
  return t;
}

/** Норма белгіленетін соңғы күн: ораза/тарауих үшін Рамазанның соңы, қалғандарға windowEnd. */
export function allowedEnd(norm, month) {
  return norm.targets[month.id] === 'days' ? month.end : month.windowEnd;
}

function valueOf(norm, v) {
  const n = Number(v) || 0;
  return norm.kind === 'count' ? n : Math.min(1, n);
}

/** Айда орындалған сан ([start, allowedEnd], ал beforeKey берілсе — одан бұрын). */
export function doneInMonth(norm, month, days, beforeKey) {
  const end = allowedEnd(norm, month);
  let sum = 0;
  for (const k of Object.keys(days)) {
    if (k < month.start || k > end) continue;
    if (beforeKey && k >= beforeKey) continue;
    const row = days[k];
    if (row && row[norm.id]) sum += valueOf(norm, row[norm.id]);
  }
  return sum;
}

const ceilQuarter = (x) => Math.max(0, Math.ceil(x * 4 - 1e-9) / 4);

/**
 * Күндік жоспар.
 * count: before, remaining, daysLeft, todayTarget, base, todayDone, status month-done|today-met|open
 * day: needed, slotsLeft, status not-today|today-done|month-done|must|optional
 * once: status today-done|month-done|optional
 */
export function dayPlan(norm, month, key, days) {
  const tgt = target(norm, month);
  if (tgt == null) return null;
  const todayDone = valueOf(norm, (days[key] || {})[norm.id]);
  const before = doneInMonth(norm, month, days, key);
  if (norm.kind === 'count') {
    const remaining = Math.max(0, tgt - before);
    const daysLeft = Math.max(1, daysInclusive(key, month.windowEnd));
    let todayTarget = remaining / daysLeft;
    todayTarget = (norm.step < 1 ? ceilQuarter(todayTarget) : Math.max(0, Math.ceil(todayTarget - 1e-9))) + 0;
    if (todayTarget < 0) todayTarget = 0;
    const base = tgt / daysInclusive(month.start, month.windowEnd);
    let status = 'open';
    if (remaining === 0) status = 'month-done';
    else if (todayDone >= todayTarget) status = 'today-met';
    return { kind: 'count', target: tgt, before, remaining, daysLeft, todayTarget, base, todayDone, status };
  }
  if (norm.kind === 'day') {
    const aEnd = allowedEnd(norm, month);
    const needed = Math.max(0, tgt - before);
    const slotsLeft = key > aEnd ? 0 : daysInclusive(key < month.start ? month.start : key, aEnd);
    let status;
    if (key > aEnd) status = 'not-today';
    else if (todayDone >= 1) status = 'today-done';
    else if (needed === 0) status = 'month-done';
    else if (needed >= slotsLeft) status = 'must';
    else status = 'optional';
    return { kind: 'day', target: tgt, before, needed, slotsLeft, todayDone, status };
  }
  const any = before + todayDone >= 1;
  return {
    kind: 'once', target: tgt, before, todayDone,
    status: todayDone >= 1 ? 'today-done' : any ? 'month-done' : 'optional',
  };
}

/** 1/1.5/2/3/4/5/6/8 × 10^k торындағы ең жақын үлкен «әдемі» сан. */
export function niceCeil(x) {
  if (!(x > 0)) return 0;
  const k = Math.pow(10, Math.floor(Math.log10(x) + 1e-12));
  for (const m of [1, 1.5, 2, 3, 4, 5, 6, 8, 10]) if (m * k >= x - 1e-9) return m * k;
  return 10 * k;
}

/** Ползунок ұшында жіберілгенде жаңа максимум: niceCeil(2 × max). */
export function expandMax(max) {
  return niceCeil(2 * max);
}

/**
 * Ползунок ұшы: niceCeil(max(norm.slider.min, 2 × бүгінгі норма, 1.25 × бүгін орындалған)), қадамға еселі.
 * @param norm норма (slider:{min,step}), @param plan dayPlan нәтижесі (немесе null)
 */
export function sliderMax(norm, plan) {
  const cfg = norm.slider || { min: 10, step: norm.step || 1 };
  const t = plan && plan.todayTarget ? plan.todayTarget : 0;
  const d = plan && plan.todayDone ? plan.todayDone : 0;
  let m = niceCeil(Math.max(cfg.min, 2 * t, 1.25 * d));
  const st = cfg.step || 1;
  m = Math.ceil(m / st - 1e-9) * st;
  return Math.round(m * 1e6) / 1e6;
}

/**
 * Кесте бойынша күтілетін/орындалған көрсеткіш (ағымдағы ай үшін).
 * Күндік нормаларда күтілетін мән бүтінге дейін кішірейтіледі (бір бірлік толмай жазаланбайды).
 */
export function paceInfo(norm, month, today, days) {
  const tgt = target(norm, month);
  if (tgt == null) return null;
  if (norm.kind === 'once') {
    return { pace: 1, expected: 0, done: doneInMonth(norm, month, days), phase: today > month.windowEnd ? 'past' : today < month.start ? 'future' : 'current' };
  }
  if (today < month.start) return { pace: 1, expected: 0, done: doneInMonth(norm, month, days), phase: 'future' };
  if (today > month.windowEnd) {
    const done = doneInMonth(norm, month, days);
    return { pace: Math.min(1, done / tgt), expected: tgt, done, phase: 'past' };
  }
  const span = daysInclusive(month.start, allowedEnd(norm, month));
  const elapsed = clamp(diffDays(month.start, today), 0, span);
  let expected = (tgt * elapsed) / span;
  if (norm.kind === 'day') expected = Math.floor(expected + 1e-9);
  const done = doneInMonth(norm, month, days, today);
  return { pace: expected <= 0 ? 1 : done / expected, expected, done, phase: 'current' };
}

export function pace(norm, month, today, days) {
  const p = paceInfo(norm, month, today, days);
  return p ? p.pace : 1;
}

/** 1 = жақсы, 0 = қатты артта. */
export function health(p) {
  return clamp((p - 0.6) / 0.4, 0, 1);
}

/** min(1, орындалған / норма) немесе null. */
export function completion(norm, month, days) {
  const t = target(norm, month);
  if (t == null) return null;
  return Math.min(1, doneInMonth(norm, month, days) / t);
}

/**
 * Норманың өсуі 0..1: айлардың орташасы (келешек айлар = 0).
 * upToMonthIdx берілсе, сол айдан кейінгі айлар 0 болып саналады (уақыт саяхаты).
 */
export function growth(norm, months, days, upToMonthIdx) {
  const lim = upToMonthIdx == null ? months.length - 1 : upToMonthIdx;
  const vals = [];
  months.forEach((m, i) => {
    const c = completion(norm, m, days);
    if (c != null) vals.push(i <= lim ? c : 0);
  });
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
}

/** Ай Gold ма: нормасы бар барлық норма толық. */
export function isGold(month, days) {
  return NORMS.every((n) => {
    const c = completion(n, month, days);
    return c == null || c >= 1 - 1e-9;
  });
}

export function goldCount(months, days) {
  return months.filter((m) => isGold(m, days)).length;
}

/** Айда орындалған нормалар саны / барлық нормалар. */
export function monthProgress(month, days) {
  let n = 0, done = 0, sum = 0;
  for (const norm of NORMS) {
    const c = completion(norm, month, days);
    if (c == null) continue;
    n++;
    sum += c;
    if (c >= 1 - 1e-9) done++;
  }
  return { total: n, done, mean: n ? sum / n : 0 };
}

/**
 * 30-пара белгілері {нөмір: 1}. Көшу: v1 күй картасында 2 (жатталды) болса — тек 2-лер белгі;
 * белгі жоқ, бірақ v2 juz30Count = N болса — соңғы N сүре (114-тен кері) белгіленеді.
 */
export function juzTicks(memo) {
  const m = memo || {};
  const out = {};
  const valid = new Set(JUZ30.map((r) => String(r[0])));
  const vals = Object.entries(m.juz30 && typeof m.juz30 === 'object' ? m.juz30 : {})
    .filter(([k]) => valid.has(k)).map(([k, v]) => [k, Number(v) || 0]);
  const legacy = vals.some(([, v]) => v >= 2);
  for (const [k, v] of vals) if (legacy ? v >= 2 : v >= 1) out[k] = 1;
  if (!Object.keys(out).length) {
    const n = Math.max(0, Math.min(JUZ30.length, Math.round(Number(m.juz30Count) || 0)));
    for (let i = 0; i < n; i++) out[String(JUZ30[JUZ30.length - 1 - i][0])] = 1;
  }
  return out;
}

export function memoStats(memo) {
  const m = memo || {};
  const total = JUZ30.length;
  const ticks = juzTicks(m);
  let surahs = 0, ayahs = 0;
  for (const [num, , ay] of JUZ30) if (ticks[num]) { surahs++; ayahs += ay; }
  return {
    surahs, ayahs, learning: 0,
    totalSurahs: total,
    totalAyahs: JUZ30.reduce((a, r) => a + r[2], 0),
    juz30Done: surahs === total,
    yfkDone: Object.entries(YFK_TARGET).every(([k, v]) => (Number(m[k]) || 0) >= v),
  };
}

/** Айлық және бонус сыйлықтар. @param {State} state */
export function prizes(state) {
  const months = getMonths(state.settings);
  const list = months.map((m) => ({ month: m.id, gold: isGold(m, state.days), amount: MONTH_PRIZE }));
  const ms = memoStats(state.memo);
  const threeGold = list.every((x) => x.gold);
  return {
    months: list,
    earned: list.filter((x) => x.gold).length * MONTH_PRIZE,
    bonus: {
      threeGold,
      juz30Done: ms.juz30Done,
      yfkDone: ms.yfkDone,
      smartWatch: threeGold && ms.juz30Done,
      kindle: threeGold && ms.juz30Done && ms.yfkDone,
    },
  };
}

/** Күннің орындалу бағасы 0..1 (null — есептелетін норма жоқ). */
export function dayScore(key, state) {
  const months = getMonths(state.settings);
  const month = monthOf(key, months);
  if (!month) return null;
  const vals = [];
  for (const norm of NORMS) {
    const p = dayPlan(norm, month, key, state.days);
    if (!p) continue;
    if (p.kind === 'count') {
      if (p.todayTarget > 0) vals.push(Math.min(1, p.todayDone / p.todayTarget));
    } else if (p.kind === 'day') {
      if (p.todayDone >= 1) vals.push(1);
      else if (p.status === 'must') vals.push(0);
    }
  }
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
}

export const GOOD_DAY = 0.8;

/** Қатарынан жақсы күндер (dayScore >= 0.8). Бүгін бос болса — кешеден санайды. */
export function streaks(today, state) {
  const months = getMonths(state.settings);
  const { start, end } = marathonRange(months);
  const last = today < end ? today : end;
  let best = 0, run = 0, runs = [];
  let logged = 0;
  for (let k = start; k <= last; k = addDays(k, 1)) {
    const s = dayScore(k, state);
    const good = s != null && s >= GOOD_DAY;
    if (good) run++; else run = 0;
    if (run > best) best = run;
    runs.push(good);
    const row = state.days[k];
    if (row && Object.values(row).some((v) => v > 0)) logged++;
  }
  let i = runs.length - 1;
  if (i >= 0 && !runs[i]) i--; // бүгін әлі бос — кешеден
  let current = 0;
  while (i >= 0 && runs[i]) { current++; i--; }
  return { current, best, logged };
}

/** Барлық 14 норманың өсуі. upToMonthIdx — сол айдан кейінгі айлар 0 (уақыт саяхаты). */
export function growthMap(state, upToMonthIdx) {
  const months = getMonths(state.settings);
  return Object.fromEntries(NORMS.map((n) => [n.id, growth(n, months, state.days, upToMonthIdx)]));
}

/**
 * Барлық 14 норманың денсаулығы. Әдепкіде ағымдағы ай бойынша; monthIdx берілсе, сол ай бойынша:
 * ағымдағы айда — кесте (pace), өткен айда — орындалу үлесі, келесі айда — 1.
 */
export function healthMap(state, today, monthIdx) {
  const months = getMonths(state.settings);
  const month = monthIdx == null ? currentMonth(today, months) : months[Math.max(0, Math.min(months.length - 1, monthIdx))];
  return Object.fromEntries(NORMS.map((n) => {
    const p = paceInfo(n, month, today, state.days);
    return [n.id, p ? health(p.pace) : 1];
  }));
}

/** Бөлік өсуі = нормалар өсуінің орташасы. */
export function partGrowth(partId, gmap) {
  const part = PARTS.find((p) => p.id === partId);
  const v = part.norms.map((id) => gmap[id] || 0);
  return v.reduce((a, b) => a + b, 0) / v.length;
}

/** Ай ішіндегі күн нөмірі (1..) ай жарығына: ай басы = 1. */
export function moonDay(today, months) {
  const m = currentMonth(today, months);
  return clamp(diffDays(m.start, today) + 1, 1, 30);
}
