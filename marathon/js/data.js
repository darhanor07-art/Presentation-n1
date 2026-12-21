// Gold пакетінің нормалары (ұйымдастырушының PDF-і бойынша), ай мерзімдері, ағаш бөліктері.

export const MONTH_ORDER = ['rajab', 'shaban', 'ramadan'];

export const DEFAULT_MONTHS = {
  rajab: { label: 'Ережеп', start: '2026-12-10', end: '2027-01-08' },
  shaban: { label: 'Шағбан', start: '2027-01-09', end: '2027-02-07' },
  // ҚМДБ бойынша Рамазан 29 күн (Ораза айт 9 наурыз); басқа нормалар 10 наурызға дейін жазылады
  ramadan: { label: 'Рамазан', start: '2027-02-08', end: '2027-03-08', windowEnd: '2027-03-10' },
};

export const MONTH_PRIZE = 30000;
export const SMART_WATCH_PRIZE = 100000;
export const KINDLE_PRIZE = 200000;
export const YFK_TARGET = { yasin: 83, fath: 29, kahf: 110 };

const G = (inner) =>
  `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${inner}</svg>`;

export const GLYPHS = {
  taproot: G('<path d="M12 3v14"/><path d="M12 17c-2 2-3 3-3 5"/><path d="M12 17c2 2 3 3 3 5"/><path d="M12 9c-3 1-5 3-6 6"/><path d="M12 11c3 1 5 3 6 5"/>'),
  laterals: G('<path d="M12 4v5"/><path d="M12 9c-3 0-6 1-9 4"/><path d="M12 9c3 0 6 1 9 4"/><path d="M12 13c-2 0-4 1-6 3"/><path d="M12 13c2 0 4 1 6 3"/><path d="M12 9v9"/>'),
  fronds: G('<path d="M12 21V10"/><path d="M12 10C8 9 6 6 6 3c3 0 6 2 6 7"/><path d="M12 10c4-1 6-4 6-7-3 0-6 2-6 7"/>'),
  dry: G('<path d="M4 5c5 1 11 4 16 13"/><path d="M9 7.5l-1.5 4"/><path d="M13 10.5l-1 4.5"/><path d="M16.5 14l-2 3.5"/>'),
  armor: G('<path d="M12 3l4 4-4 4-4-4z"/><path d="M12 11l4 4-4 4-4-4z"/><path d="M4 7l4 4-4 4"/><path d="M20 7l-4 4 4 4"/>'),
  flowers: G('<circle cx="12" cy="12" r="2"/><ellipse cx="12" cy="6" rx="2" ry="3.2"/><ellipse cx="12" cy="18" rx="2" ry="3.2"/><ellipse cx="6" cy="12" rx="3.2" ry="2"/><ellipse cx="18" cy="12" rx="3.2" ry="2"/>'),
  dates: G('<path d="M12 3v4"/><path d="M12 7c-4 0-6 3-6 6"/><path d="M12 7c4 0 6 3 6 6"/><ellipse cx="6" cy="16" rx="1.6" ry="2.6"/><ellipse cx="12" cy="17" rx="1.6" ry="2.6"/><ellipse cx="18" cy="16" rx="1.6" ry="2.6"/>'),
  sky: G('<path d="M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z"/>'),
};

/** Ағаштың 8 бөлігі. */
export const PARTS = [
  { id: 'taproot', label: 'Негізгі тамыр', verb: 'тереңдеді', norms: ['quran'] },
  { id: 'laterals', label: 'Бүйір тамырлар', verb: 'тарады', norms: ['kitap', 'kitap2', 'rnk'] },
  { id: 'armor', label: 'Діңнің сауыты', verb: 'жабылды', norms: ['jawshan'] },
  { id: 'fronds', label: 'Жаңа жапырақтар', verb: 'жапырақ жайды', norms: ['tahajjud', 'duha', 'sunnah', 'tarawih'] },
  { id: 'dry', label: 'Құрғақ жапырақтар', verb: 'түсті', norms: ['qaza'] },
  { id: 'flowers', label: 'Гүлдер', verb: 'ашылды', norms: ['salawat'] },
  { id: 'dates', label: 'Құрма шоқтары', verb: 'піседі', norms: ['oraza'] },
  { id: 'sky', label: 'Жұлдыздар мен нұр', verb: 'жарығы күшейді', norms: ['names99', 'tawhid'] },
];

/**
 * Нормалар (PDF тәртібімен). targets: сан | 'days' (Рамазан күндері) | null (бұл айда жоқ).
 * kind: count (санау) | day (күніне бір белгі) | once (айына бір рет).
 */
export const NORMS = [
  { id: 'quran', label: 'Құран Кәрім', short: 'Құран', unit: 'бет', kind: 'count', step: 1, quick: [1, 5, 10, 20], slider: { min: 20, step: 1 }, part: 'taproot', targets: { rajab: 300, shaban: 400, ramadan: 600 } },
  { id: 'kitap', label: 'Кітап', short: 'Кітап', unit: 'бет', kind: 'count', step: 1, quick: [5, 10, 20, 50], slider: { min: 30, step: 1 }, part: 'laterals', targets: { rajab: 400, shaban: 550, ramadan: 400 } },
  { id: 'kitap2', label: 'Кітап 2', short: 'Кітап 2', unit: 'бет', kind: 'count', step: 1, quick: [5, 10, 20], slider: { min: 20, step: 1 }, part: 'laterals', targets: { rajab: 200, shaban: 250, ramadan: 200 } },
  { id: 'rnk', label: 'РНК', short: 'РНК', unit: 'бет', kind: 'count', step: 1, quick: [1, 5, 10], slider: { min: 10, step: 1 }, part: 'laterals', targets: { rajab: 100, shaban: 120, ramadan: 100 } },
  { id: 'jawshan', label: 'Жәушән', short: 'Жәушән', unit: 'рет', hint: 'толық оқу', kind: 'count', step: 0.25, quick: [0.25, 0.5, 1], slider: { min: 2, step: 0.25 }, part: 'armor', targets: { rajab: 4, shaban: 6, ramadan: 8 } },
  { id: 'tawhid', label: 'Таухиднаме', short: 'Таухиднаме', unit: 'рет', hint: 'толық оқу', kind: 'count', step: 1, quick: [1], slider: { min: 2, step: 1 }, part: 'sky', targets: { rajab: 4, shaban: 4, ramadan: 4 } },
  { id: 'oraza', label: 'Ораза', short: 'Ораза', unit: 'күн', kind: 'day', step: 1, quick: [], part: 'dates', targets: { rajab: 8, shaban: 13, ramadan: 'days' } },
  { id: 'tahajjud', label: 'Тәһажжуд', short: 'Тәһажжуд', unit: 'рет', kind: 'day', step: 1, quick: [], part: 'fronds', targets: { rajab: 16, shaban: 20, ramadan: 25 } },
  { id: 'duha', label: 'Духа / Әууабин', short: 'Духа', unit: 'күн', kind: 'day', step: 1, quick: [], part: 'fronds', targets: { rajab: 20, shaban: 20, ramadan: 20 } },
  { id: 'sunnah', label: 'Бекітілмеген сүннет', short: 'Сүннет', unit: 'күн', kind: 'day', step: 1, quick: [], part: 'fronds', targets: { rajab: 9, shaban: 9, ramadan: 9 } },
  { id: 'qaza', label: 'Қаза', short: 'Қаза', unit: 'күн', hint: '1 = бір күндік қаза: 5 уақыт + үтір', kind: 'count', step: 1, quick: [1], slider: { min: 3, step: 1 }, part: 'dry', targets: { rajab: 7, shaban: 9, ramadan: 9 } },
  { id: 'tarawih', label: 'Тарауих', short: 'Тарауих', unit: 'рет', kind: 'day', step: 1, quick: [], part: 'fronds', targets: { rajab: null, shaban: null, ramadan: 'days' } },
  { id: 'salawat', label: 'Салауат', short: 'Салауат', unit: 'рет', kind: 'count', step: 1, quick: [100, 500, 1000], slider: { min: 1000, step: 10 }, part: 'flowers', targets: { rajab: 15000, shaban: 20000, ramadan: 30000 } },
  { id: 'names99', label: '99 есім', short: '99 есім', unit: 'рет', hint: 'айына бір рет', kind: 'once', step: 1, quick: [], part: 'sky', targets: { rajab: 1, shaban: 1, ramadan: 1 } },
];

export const NORM_BY_ID = Object.fromEntries(NORMS.map((n) => [n.id, n]));
export const PART_BY_ID = Object.fromEntries(PARTS.map((p) => [p.id, p]));

/** 30-пара (Әмма): [нөмір, атауы, аят саны] — 37 сүре, 564 аят. */
export const JUZ30 = [
  [78, 'Нәбә', 40], [79, 'Нәзиғат', 46], [80, 'Абаса', 42], [81, 'Тәкуир', 29], [82, 'Инфитар', 19],
  [83, 'Мутаффифин', 36], [84, 'Иншиқақ', 25], [85, 'Буруж', 22], [86, 'Тарық', 17], [87, 'Ағла', 19],
  [88, 'Ғашия', 26], [89, 'Фәжр', 30], [90, 'Бәләд', 20], [91, 'Шәмс', 15], [92, 'Ләйл', 21],
  [93, 'Духа', 11], [94, 'Инширах', 8], [95, 'Тин', 8], [96, 'Ағләқ', 19], [97, 'Қадр', 5],
  [98, 'Бәййина', 8], [99, 'Зілзала', 8], [100, 'Әдият', 11], [101, 'Қариға', 11], [102, 'Тәкәсур', 8],
  [103, 'Ғаср', 3], [104, 'Һумаза', 9], [105, 'Фил', 5], [106, 'Құрайыш', 4], [107, 'Мағун', 7],
  [108, 'Кәусар', 3], [109, 'Кафирун', 6], [110, 'Наср', 3], [111, 'Мәсәд', 5], [112, 'Ихлас', 4],
  [113, 'Фәләқ', 5], [114, 'Нас', 6],
];

/** Күнделікті экрандағы санат (қойынды) тізімі. memo — норма емес, жаттау ползунок. */
export const CATEGORIES = [
  { id: 'read', label: 'Оқу', norms: ['quran', 'kitap', 'kitap2', 'rnk'] },
  { id: 'dhikr', label: 'Зікір', norms: ['salawat', 'jawshan', 'tawhid', 'names99'] },
  { id: 'prayer', label: 'Намаз', norms: ['tahajjud', 'duha', 'sunnah', 'tarawih', 'qaza', 'oraza'] },
  { id: 'memo', label: 'Жаттау', norms: [] },
];

export const YFK = [
  { id: 'yasin', label: 'Ясин', max: 83 },
  { id: 'fath', label: 'Фатх', max: 29 },
  { id: 'kahf', label: 'Кәһф', max: 110 },
];

/** «Жаттау» ползунок: store.memo өрісі, ең үлкен мән. */
export const MEMO_SLIDERS = [
  { id: 'juz30Count', label: '30-пара', unit: 'сүре', max: JUZ30.length },
  { id: 'yasin', label: 'Ясин', unit: 'аят', max: 83 },
  { id: 'fath', label: 'Фатх', unit: 'аят', max: 29 },
  { id: 'kahf', label: 'Кәһф', unit: 'аят', max: 110 },
];
