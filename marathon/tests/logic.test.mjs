import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.__MARATHON_TODAY = '2026-12-20';

const D = await import('../js/dates.js');
const L = await import('../js/logic.js');
const { NORM_BY_ID, NORMS, JUZ30 } = await import('../js/data.js');

const months = L.getMonths(null);
const [rajab, shaban, ramadan] = months;
const N = (id) => NORM_BY_ID[id];
const emptyState = () => ({ days: {}, settings: {}, memo: { juz30Count: 0, yasin: 0, fath: 0, kahf: 0 } });

function setDay(state, key, id, v) {
  (state.days[key] ||= {})[id] = v;
}
/** Айдың барлық нормасын толық орындайды. */
function fillMonth(state, m) {
  for (const n of NORMS) {
    const t = L.target(n, m);
    if (t == null) continue;
    if (n.kind === 'count') setDay(state, m.start, n.id, t);
    else for (let i = 0; i < t; i++) setDay(state, D.addDays(m.start, i), n.id, 1);
  }
}
function perfectDay(state, key) {
  const m = L.monthOf(key, months);
  for (const n of NORMS) {
    const p = L.dayPlan(n, m, key, state.days);
    if (!p || p.status === 'not-today') continue;
    if (p.kind === 'count') setDay(state, key, n.id, p.todayTarget);
    else setDay(state, key, n.id, 1);
  }
}

test('dates: local parsing, todayKey override, weekday', () => {
  assert.equal(D.todayKey(), '2026-12-20');
  assert.equal(D.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(D.diffDays('2026-12-10', '2027-03-10'), 90);
  assert.equal(D.daysInclusive('2026-12-10', '2027-03-10'), 91);
  assert.equal(D.kkDate('2026-12-20'), '20 желтоқсан, жексенбі');
  assert.equal(D.weekday('2026-12-10'), 3); // бейсенбі
});

test('month windows', () => {
  assert.equal(L.monthOf('2026-12-10', months).id, 'rajab');
  assert.equal(L.monthOf('2027-01-08', months).id, 'rajab');
  assert.equal(L.monthOf('2027-01-09', months).id, 'shaban');
  assert.equal(L.monthOf('2027-02-08', months).id, 'ramadan');
  assert.equal(L.monthOf('2027-03-10', months).id, 'ramadan');
  assert.equal(L.monthOf('2027-03-11', months), null);
  assert.equal(L.monthOf('2026-12-09', months), null);
  assert.equal(D.daysInclusive(rajab.start, rajab.end), 30);
  assert.equal(D.daysInclusive(shaban.start, shaban.end), 30);
  assert.equal(D.daysInclusive(ramadan.start, ramadan.end), 29);
  assert.equal(L.validateMonths(months), null);
  assert.ok(L.validateMonths(L.getMonths({ months: { shaban: { start: '2027-01-12', end: '2027-02-07' } } })));
});

test('targets match the PDF Gold column', () => {
  const t = (id) => months.map((m) => L.target(N(id), m));
  assert.deepEqual(t('quran'), [300, 400, 600]);
  assert.deepEqual(t('kitap'), [400, 550, 400]);
  assert.deepEqual(t('kitap2'), [200, 250, 200]);
  assert.deepEqual(t('rnk'), [100, 120, 100]);
  assert.deepEqual(t('jawshan'), [4, 6, 8]);
  assert.deepEqual(t('tawhid'), [4, 4, 4]);
  assert.deepEqual(t('oraza'), [8, 13, 29]);
  assert.deepEqual(t('tahajjud'), [16, 20, 25]);
  assert.deepEqual(t('duha'), [20, 20, 20]);
  assert.deepEqual(t('sunnah'), [9, 9, 9]);
  assert.deepEqual(t('qaza'), [7, 9, 9]);
  assert.deepEqual(t('tarawih'), [null, null, 29]);
  assert.deepEqual(t('salawat'), [15000, 20000, 30000]);
  assert.deepEqual(t('names99'), [1, 1, 1]);
  assert.equal(NORMS.length, 14);
});

test('Ramadan oraza/tarawih = Ramadan days, tickable only 02-08..03-08', () => {
  assert.equal(L.target(N('oraza'), ramadan), 29);
  assert.equal(L.target(N('tarawih'), ramadan), 29);
  assert.equal(L.allowedEnd(N('oraza'), ramadan), '2027-03-08');
  assert.equal(L.allowedEnd(N('quran'), ramadan), '2027-03-10');
  const days = {};
  assert.equal(L.dayPlan(N('oraza'), ramadan, '2027-03-09', days).status, 'not-today');
  assert.equal(L.dayPlan(N('oraza'), ramadan, '2027-03-10', days).slotsLeft, 0);
  const last = L.dayPlan(N('oraza'), ramadan, '2027-03-08', days);
  assert.equal(last.slotsLeft, 1);
  assert.equal(last.status, 'must');
  assert.notEqual(L.dayPlan(N('quran'), ramadan, '2027-03-10', days).status, 'not-today');
  // кеш тапсырылған күндер санына кірмейді
  assert.equal(L.doneInMonth(N('oraza'), ramadan, { '2027-03-09': { oraza: 1 } }), 0);
  // 03-09-ға ұзартылса — 30
  const m2 = L.getMonths({ months: { ramadan: { start: '2027-02-08', end: '2027-03-09', windowEnd: '2027-03-10' } } })[2];
  assert.equal(L.target(N('oraza'), m2), 30);
  assert.equal(L.target(N('tarawih'), m2), 30);
  assert.equal(L.target(N('tarawih'), rajab), null);
  assert.equal(L.dayPlan(N('tarawih'), rajab, '2026-12-15', days), null);
});

test('adaptive count targets', () => {
  const quran = N('quran');
  // 1-күн: 300/30 = 10
  let p = L.dayPlan(quran, rajab, '2026-12-10', {});
  assert.equal(p.todayTarget, 10);
  assert.equal(p.daysLeft, 30);
  assert.equal(p.status, 'open');
  // 3-күн, 10-ы 10 желтоқсанда, 11 желтоқсан өткізіп алынған: 290 / 28 → 11
  const days = { '2026-12-10': { quran: 10 } };
  p = L.dayPlan(quran, rajab, '2026-12-12', days);
  assert.equal(p.before, 10);
  assert.equal(p.remaining, 290);
  assert.equal(p.daysLeft, 28);
  assert.equal(p.todayTarget, 11);
  assert.equal(p.base, 10);
  // бүгінгі жоспар бүгінгі жазумен өзгермейді
  days['2026-12-12'] = { quran: 11 };
  p = L.dayPlan(quran, rajab, '2026-12-12', days);
  assert.equal(p.todayTarget, 11);
  assert.equal(p.status, 'today-met');
  assert.equal(p.todayDone, 11);
  // артық орындау: 300 бетті бірінші күні оқыса, келесі күндері норма 0
  const over = { '2026-12-10': { quran: 320 } };
  p = L.dayPlan(quran, rajab, '2026-12-11', over);
  assert.equal(p.remaining, 0);
  assert.equal(p.todayTarget, 0);
  assert.equal(p.status, 'month-done');
  // ішінара артық орындау норманы азайтады
  p = L.dayPlan(quran, rajab, '2026-12-11', { '2026-12-10': { quran: 60 } });
  assert.equal(p.todayTarget, Math.ceil(240 / 29));
  // соңғы күні — қалғанының бәрі
  p = L.dayPlan(quran, rajab, '2027-01-08', { '2026-12-10': { quran: 250 } });
  assert.equal(p.todayTarget, 50);
  // Рамазанда терезе 10 наурызға дейін: 600 / 31
  p = L.dayPlan(quran, ramadan, '2027-02-08', {});
  assert.equal(p.daysLeft, 31);
  assert.equal(p.todayTarget, Math.ceil(600 / 31));
});

test('jawshan rounds to quarters', () => {
  const j = N('jawshan');
  assert.equal(L.dayPlan(j, rajab, '2026-12-10', {}).todayTarget, 0.25); // 4/30 = .133
  assert.equal(L.dayPlan(j, shaban, '2027-01-09', {}).todayTarget, 0.25); // 6/30 = .2
  assert.equal(L.dayPlan(j, ramadan, '2027-02-08', {}).todayTarget, 0.5); // 8/31 = .258 -> .5
  assert.equal(L.dayPlan(j, rajab, '2026-12-11', { '2026-12-10': { jawshan: 3.75 } }).todayTarget, 0.25); // қалды .25
});

test('day-kind: must vs optional', () => {
  const t = N('tahajjud'); // Ережеп 16
  let p = L.dayPlan(t, rajab, '2026-12-10', {});
  assert.equal(p.needed, 16);
  assert.equal(p.slotsLeft, 30);
  assert.equal(p.status, 'optional');
  p = L.dayPlan(t, rajab, '2026-12-25', {}); // 15 күн қалды, 16 керек
  assert.equal(p.slotsLeft, 15);
  assert.equal(p.status, 'must');
  p = L.dayPlan(t, rajab, '2026-12-24', {}); // 16 күн қалды, 16 керек
  assert.equal(p.status, 'must');
  p = L.dayPlan(t, rajab, '2026-12-23', {});
  assert.equal(p.status, 'optional');
  p = L.dayPlan(t, rajab, '2026-12-24', { '2026-12-24': { tahajjud: 1 } });
  assert.equal(p.status, 'today-done');
  // норма толған соң
  const full = {};
  for (let i = 0; i < 16; i++) full[D.addDays('2026-12-10', i)] = { tahajjud: 1 };
  assert.equal(L.dayPlan(t, rajab, '2026-12-30', full).status, 'month-done');
});

test('once: names99', () => {
  const n = N('names99');
  assert.equal(L.dayPlan(n, rajab, '2026-12-15', {}).status, 'optional');
  assert.equal(L.dayPlan(n, rajab, '2026-12-16', { '2026-12-15': { names99: 1 } }).status, 'month-done');
  assert.equal(L.dayPlan(n, rajab, '2026-12-15', { '2026-12-15': { names99: 1 } }).status, 'today-done');
  assert.equal(L.dayPlan(n, shaban, '2027-01-10', { '2026-12-15': { names99: 1 } }).status, 'optional');
  // бір айда бірнеше рет белгіленсе де 1-ден артпайды
  assert.equal(L.doneInMonth(n, rajab, { a: {}, '2026-12-15': { names99: 1 }, '2026-12-16': { names99: 1 } }), 2);
  assert.equal(L.completion(n, rajab, { '2026-12-15': { names99: 1 }, '2026-12-16': { names99: 1 } }), 1);
});

test('pace and health', () => {
  const quran = N('quran');
  const today = '2026-12-20'; // 10 күн өтті (10..19)
  let info = L.paceInfo(quran, rajab, today, {});
  assert.equal(info.expected, 300 * 10 / 30);
  assert.equal(info.pace, 0);
  assert.equal(L.health(info.pace), 0);
  info = L.paceInfo(quran, rajab, today, { '2026-12-10': { quran: 100 } });
  assert.equal(info.pace, 1);
  assert.equal(L.health(1), 1);
  assert.ok(Math.abs(L.health(0.8) - 0.5) < 1e-9);
  assert.equal(L.health(0.5), 0);
  assert.equal(L.pace(quran, shaban, today, {}), 1); // келешек ай
  assert.equal(L.pace(quran, rajab, '2027-01-20', { '2026-12-10': { quran: 150 } }), 0.5); // өткен ай
  // күндік норма: бірінші күндері жазаланбайды
  assert.equal(L.pace(N('tahajjud'), rajab, '2026-12-11', {}), 1);
  const hm = L.healthMap(emptyState(), today);
  assert.equal(hm.quran, 0);
  assert.equal(hm.tarawih, 1); // Ережепте тарауих жоқ
  assert.equal(hm.names99, 1);
  assert.equal(Object.keys(hm).length, 14);
});

test('growth averaging: future months count as 0', () => {
  const st = emptyState();
  assert.equal(L.growth(N('quran'), months, st.days), 0);
  setDay(st, '2026-12-10', 'quran', 300);
  assert.ok(Math.abs(L.growth(N('quran'), months, st.days) - 1 / 3) < 1e-9);
  setDay(st, '2027-01-09', 'quran', 200); // Шағбан 200/400 = .5
  assert.ok(Math.abs(L.growth(N('quran'), months, st.days) - (1 + 0.5) / 3) < 1e-9);
  // тарауих тек Рамазан бойынша
  for (let i = 0; i < 29; i++) setDay(st, D.addDays('2027-02-08', i), 'tarawih', 1);
  assert.equal(L.growth(N('tarawih'), months, st.days), 1);
  // 99 есім: әр ай 1/3
  setDay(st, '2026-12-11', 'names99', 1);
  assert.ok(Math.abs(L.growth(N('names99'), months, st.days) - 1 / 3) < 1e-9);
  const gm = L.growthMap(st);
  assert.equal(Object.keys(gm).length, 14);
  assert.ok(Math.abs(L.partGrowth('sky', gm) - (1 / 3 + 0) / 2) < 1e-9);
  // артық орындау 1-ден аспайды
  setDay(st, '2026-12-12', 'quran', 5000);
  assert.ok(L.growth(N('quran'), months, st.days) <= 1);
});

test('isGold and goldCount', () => {
  const st = emptyState();
  assert.equal(L.isGold(rajab, st.days), false);
  fillMonth(st, rajab);
  assert.equal(L.isGold(rajab, st.days), true);
  assert.equal(L.isGold(shaban, st.days), false);
  assert.equal(L.goldCount(months, st.days), 1);
  setDay(st, rajab.start, 'qaza', 6); // бір норма жетпейді
  assert.equal(L.isGold(rajab, st.days), false);
  assert.equal(L.monthProgress(rajab, st.days).total, 13);
  assert.equal(L.monthProgress(ramadan, st.days).total, 14);
});

test('prizes incl. bonus', () => {
  const st = emptyState();
  let p = L.prizes(st);
  assert.equal(p.earned, 0);
  assert.equal(p.bonus.threeGold, false);
  fillMonth(st, rajab);
  p = L.prizes(st);
  assert.equal(p.earned, 30000);
  assert.equal(p.months[0].gold, true);
  fillMonth(st, shaban);
  fillMonth(st, ramadan);
  p = L.prizes(st);
  assert.equal(p.earned, 90000);
  assert.equal(p.bonus.threeGold, true);
  assert.equal(p.bonus.smartWatch, false);
  st.memo.juz30Count = JUZ30.length;
  p = L.prizes(st);
  assert.equal(p.bonus.juz30Done, true);
  assert.equal(p.bonus.smartWatch, true);
  assert.equal(p.bonus.kindle, false);
  st.memo.yasin = 83; st.memo.fath = 29; st.memo.kahf = 109;
  assert.equal(L.prizes(st).bonus.kindle, false);
  st.memo.kahf = 110;
  assert.equal(L.prizes(st).bonus.kindle, true);
  // Gold-сыз Juz30 — сыйлық жоқ
  const st2 = emptyState();
  st2.memo.juz30Count = JUZ30.length;
  assert.equal(L.prizes(st2).bonus.smartWatch, false);
});

test('memo stats: ticks, exact ayahs, migrations', () => {
  const ticks = { juz30: { 78: 1, 114: 1, 113: 1 }, yasin: 83, fath: 29, kahf: 110 };
  const s = L.memoStats(ticks);
  assert.equal(s.surahs, 3);
  assert.equal(s.ayahs, 40 + 6 + 5);
  assert.equal(s.totalSurahs, 37);
  assert.equal(s.totalAyahs, 564);
  assert.equal(s.juz30Done, false);
  assert.equal(s.yfkDone, true);
  const all = {}; for (const [n] of JUZ30) all[n] = 1;
  assert.equal(L.memoStats({ juz30: all }).juz30Done, true);
  assert.equal(L.memoStats({ juz30: all }).ayahs, 564);
  assert.equal(L.memoStats({ juz30: { 78: 1, 999: 1 } }).surahs, 1); // белгісіз нөмір еленбейді
  // v2: juz30Count = N -> соңғы N сүре (114-тен кері)
  assert.deepEqual(L.juzTicks({ juz30Count: 2 }), { 114: 1, 113: 1 });
  assert.equal(L.memoStats({ juz30Count: 12 }).surahs, 12);
  assert.equal(L.memoStats({ juz30Count: 99 }).surahs, 37);
  assert.equal(L.memoStats({ juz30Count: 2 }).ayahs, 6 + 5);
  // белгі бар болса juz30Count еленбейді
  assert.deepEqual(L.juzTicks({ juz30: { 80: 1 }, juz30Count: 5 }), { 80: 1 });
  // v1 күй картасы: тек 2 (жатталды) белгіге айналады
  assert.deepEqual(L.juzTicks({ juz30: { 78: 2, 79: 2, 80: 1 } }), { 78: 1, 79: 1 });
  assert.equal(L.memoStats({ juz30: { 78: 2, 79: 2, 80: 1 } }).surahs, 2);
  assert.equal(L.memoStats(null).surahs, 0);
});

test('sliderMax: nice ceiling of max(min, 2 x todayTarget, todayDone)', () => {
  const q = N('quran');
  assert.equal(L.niceCeil(20), 20);
  assert.equal(L.niceCeil(21), 30);
  assert.equal(L.niceCeil(1000), 1000);
  assert.equal(L.niceCeil(1001), 1500);
  assert.equal(L.niceCeil(2), 2);
  assert.equal(L.niceCeil(0), 0);
  assert.equal(L.sliderMax(q, { todayTarget: 3, todayDone: 0 }), 20); // min
  assert.equal(L.sliderMax(q, { todayTarget: 10, todayDone: 0 }), 20); // 2x10 = 20
  assert.equal(L.sliderMax(q, { todayTarget: 12, todayDone: 0 }), 30); // 24 -> 30
  assert.equal(L.sliderMax(q, { todayTarget: 3, todayDone: 25 }), 40); // 1.25 x 25 = 31.25 -> 40
  assert.equal(L.sliderMax(q, { todayTarget: 3, todayDone: 16 }), 20); // 1.25 x 16 = 20
  assert.equal(L.sliderMax(q, { todayTarget: 3, todayDone: 20 }), 30); // 25 -> 30
  assert.equal(L.expandMax(20), 40);
  assert.equal(L.expandMax(30), 60);
  assert.equal(L.expandMax(25), 50);
  assert.equal(L.expandMax(1000), 2000);
  assert.equal(L.expandMax(2), 4);
  assert.ok(L.expandMax(L.sliderMax(q, null)) >= 2 * L.sliderMax(q, null));
  assert.equal(L.sliderMax(q, null), 20);
  // тәуелсіз күн: Құран Ережеп 300/30 = 10 / күн
  const st = emptyState();
  const plan = L.dayPlan(q, rajab, '2026-12-10', st.days);
  assert.equal(plan.todayTarget, 10);
  assert.equal(L.sliderMax(q, plan), 20);
  // салауат: min 1000, қадам 10
  const sal = N('salawat');
  const sp = L.dayPlan(sal, rajab, '2026-12-10', st.days);
  assert.equal(sp.todayTarget, 500);
  assert.equal(L.sliderMax(sal, sp), 1000);
  assert.equal(L.sliderMax(sal, { todayTarget: 1000, todayDone: 0 }), 2000);
  // жәушән: ширек қадам, min 2
  const jw = N('jawshan');
  assert.equal(L.sliderMax(jw, { todayTarget: 0.25, todayDone: 0 }), 2);
  assert.equal(L.sliderMax(jw, { todayTarget: 0.25, todayDone: 2.25 }), 3); // 2.8 -> 3
  assert.equal(L.sliderMax(jw, { todayTarget: 2, todayDone: 0 }) % 0.25, 0);
  // барлық ползунок-нормалардың max-ы қадамға еселі және ≥ min
  for (const n of NORMS.filter((x) => x.kind === 'count')) {
    const mx = L.sliderMax(n, { todayTarget: 7, todayDone: 3 });
    assert.ok(mx >= n.slider.min, n.id);
    assert.ok(Math.abs(mx / n.slider.step - Math.round(mx / n.slider.step)) < 1e-9, n.id);
  }
});

test('growthMap(upToMonthIdx): later months count 0', () => {
  const st = emptyState();
  fillMonth(st, rajab);
  fillMonth(st, shaban);
  const all = L.growthMap(st);
  assert.ok(Math.abs(all.quran - 2 / 3) < 1e-9);
  const g0 = L.growthMap(st, 0); // Ережепке дейін
  assert.ok(Math.abs(g0.quran - 1 / 3) < 1e-9);
  const g1 = L.growthMap(st, 1);
  assert.ok(Math.abs(g1.quran - 2 / 3) < 1e-9);
  assert.deepEqual(L.growthMap(st, 2), all);
  assert.equal(g0.tarawih, 0); // Рамазан ғана — Ережепте 0
  assert.equal(L.growthMap(st, undefined).quran, all.quran);
  // шамадан тыс индекс = барлығы
  assert.deepEqual(L.growthMap(st, 9), all);
});

test('healthMap(monthIdx): pace for current, completion for past, 1 for future', () => {
  const st = emptyState();
  const today = '2027-01-20'; // Шағбан
  setDay(st, '2026-12-10', 'quran', 150); // Ережеп 150/300 = 0.5 -> health 0
  setDay(st, '2026-12-10', 'kitap', 400); // Ережеп толық -> 1
  const h0 = L.healthMap(st, today, 0);
  assert.equal(h0.quran, 0);
  assert.equal(h0.kitap, 1);
  const h2 = L.healthMap(st, today, 2); // Рамазан — келешек
  assert.ok(Object.values(h2).every((v) => v === 1));
  const h1 = L.healthMap(st, today, 1); // ағымдағы ай: кесте бойынша
  assert.equal(h1.quran, 0);
  assert.deepEqual(L.healthMap(st, today), h1); // әдепкі = ағымдағы
  assert.equal(Object.keys(h0).length, 14);
});

test('dayScore', () => {
  const st = emptyState();
  assert.equal(L.dayScore('2027-03-11', st), null);
  assert.equal(L.dayScore('2026-12-10', st), 0); // бос күн
  perfectDay(st, '2026-12-10');
  assert.equal(L.dayScore('2026-12-10', st), 1);
  // жартылай: тек Құран нормасы
  const st2 = emptyState();
  setDay(st2, '2026-12-10', 'quran', 10);
  const s = L.dayScore('2026-12-10', st2);
  assert.ok(s > 0 && s < 0.2);
  // міндетті күндік норма орындалмаса — 0 есептеледі
  const st3 = emptyState();
  const must = L.dayScore('2026-12-25', st3);
  assert.equal(must, 0);
  setDay(st3, '2026-12-25', 'tahajjud', 1);
  assert.ok(L.dayScore('2026-12-25', st3) > 0);
});

test('streaks', () => {
  const st = emptyState();
  for (const k of ['2026-12-10', '2026-12-11', '2026-12-12']) perfectDay(st, k);
  for (let d = 14; d <= 19; d++) perfectDay(st, `2026-12-${d}`);
  let s = L.streaks('2026-12-20', st); // бүгін бос — кешеден санайды
  assert.equal(s.current, 6);
  assert.equal(s.best, 6);
  assert.equal(s.logged, 9);
  perfectDay(st, '2026-12-20');
  s = L.streaks('2026-12-20', st);
  assert.equal(s.current, 7);
  assert.equal(L.streaks('2026-12-20', emptyState()).current, 0);
  // үзіліс
  const st2 = emptyState();
  perfectDay(st2, '2026-12-10');
  perfectDay(st2, '2026-12-11');
  perfectDay(st2, '2026-12-13');
  s = L.streaks('2026-12-20', st2);
  assert.equal(s.best, 2);
  assert.equal(s.current, 0);
});

test('moon day and current month', () => {
  assert.equal(L.moonDay('2026-12-20', months), 11);
  assert.equal(L.currentMonth('2026-12-01', months).id, 'rajab');
  assert.equal(L.currentMonth('2027-04-01', months).id, 'ramadan');
});
