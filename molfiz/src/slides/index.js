import { EXAMPLES } from '../data/problems.js';
import { T } from '../strings.js';
import { THEORY } from './theory.js';
import { SCENES as EX } from './examples.js';

/* 40 слайд: теория мен мысалдар кезектеседі (оқулықтағы реті). Титульдік слайд жоқ.
   Мысал k → слайд нөмірі кестесі (Shift+Enter): EX_SLIDE[k]. */
const ORDER = [
  ['t', 1], ['t', 2], ['t', 3], ['t', 4], ['t', 5], ['t', 6], ['t', 7], ['e', 1], ['e', 2], ['e', 3],
  ['t', 11], ['e', 4], ['e', 5], ['t', 14], ['t', 15], ['e', 6], ['e', 7], ['e', 8], ['e', 9], ['e', 10],
  ['t', 21], ['e', 11], ['e', 12], ['t', 24], ['e', 13], ['e', 14], ['e', 15], ['e', 16], ['t', 29], ['e', 17],
  ['e', 18], ['e', 19], ['t', 33], ['e', 20], ['e', 21], ['e', 22], ['t', 37], ['e', 23], ['e', 24], ['t', 40],
];
export const SLIDES = [];
export const EX_SLIDE = {};
ORDER.forEach(([kind, k], i) => {
  const n = i + 1;
  if (kind === 't') SLIDES.push(Object.assign({ kind: 'theory', n, title: THEORY[k].title }, THEORY[k]));
  else { const e = EXAMPLES[k - 1]; EX_SLIDE[k] = n; SLIDES.push({ kind: 'problem', ex: true, n, num: k, k, problem: e, build: EX[k], title: T.titleExample(k, e.title) }); }
});
export const TOTAL = SLIDES.length;
