import { EXAMPLES, PROBLEMS } from '../data/problems.js';
import { T } from '../strings.js';
import { THEORY } from './theory.js';
import { CUSTOM } from './custom.js';
import { EXAMPLE_SCENES, PROBLEM_SCENES } from './problems.js';

/* 20 слайд: 1–6 теория, 7–8 мысалдар, 9–10 жұптық жұмыс, 11 детективтер, 12–15 істер 1–4, 16–20 қорғау, жеке жұмыс, дискриминант, күн жүйесі, үй тапсырмасы. Титульдік слайд жоқ. */
export const OFFSET = 11;                   // іс k = слайд k + OFFSET
export const SLIDES = [];
const th = (n, d) => SLIDES.push(Object.assign({ kind: 'theory', n }, d));
for (let n = 1; n <= 6; n++) th(n, THEORY[n]);
EXAMPLES.forEach((e, i) => SLIDES.push({ kind: 'problem', ex: true, n: 7 + i, num: e.n, k: e.n, problem: e, build: EXAMPLE_SCENES[e.n], title: T.titleExample(e.n, e.title) }));
th(9, CUSTOM[9]); th(10, CUSTOM[10]); th(11, CUSTOM[11]);
PROBLEMS.forEach((p) => SLIDES.push({ kind: 'problem', ex: false, n: p.n + OFFSET, num: p.n, k: p.n, problem: p, build: PROBLEM_SCENES[p.n], title: T.titleProblem(p.n, p.title) }));
for (let n = 16; n <= 20; n++) th(n, CUSTOM[n]);
export const TOTAL = SLIDES.length;
