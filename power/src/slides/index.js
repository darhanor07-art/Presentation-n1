import { EXAMPLES, PROBLEMS } from '../data/problems.js';
import { T } from '../strings.js';
import { THEORY } from './theory.js';
import { SCENES as EX } from './examples.js';
import { SCENES as P1_5 } from './p1_5.js';
import { SCENES as P6_10 } from './p6_10.js';

/* 19 слайдов: 1–6 теория, 7–8 мысалдар (17, 18), 9–18 есептер 1–10, 19 қорытынды. Титульного слайда нет. */
const SC = Object.assign({}, P1_5, P6_10);
export const OFFSET = 8;                    // есеп k = слайд k + OFFSET
export const SLIDES = [];
for (let n = 1; n <= 6; n++) SLIDES.push(Object.assign({ kind: 'theory', n }, THEORY[n]));
EXAMPLES.forEach((e, i) => {
  SLIDES.push({ kind: 'problem', ex: true, n: 7 + i, num: e.n, k: e.n, problem: e, build: EX[e.n], title: T.titleExample(e.n, e.title) });
});
PROBLEMS.forEach((p) => {
  SLIDES.push({ kind: 'problem', ex: false, n: p.n + OFFSET, num: p.n, k: p.n, problem: p, build: SC[p.n], title: T.titleProblem(p.n, p.title) });
});
SLIDES.push(Object.assign({ kind: 'theory', n: 19 }, THEORY[19]));
export const TOTAL = SLIDES.length;
