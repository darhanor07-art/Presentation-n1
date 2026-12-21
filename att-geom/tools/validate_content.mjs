// Мазмұнды тексеру: сызба id-лары, токендер, тараулар, жауаптар.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const figs = JSON.parse(fs.readFileSync(path.join(root, 'content/figures.json'), 'utf8'));
let bad = 0; const err = (...a) => { bad++; console.log('✗', ...a); };
for (const name of ['att1', 'att2']) {
  const C = (await import(pathToFileURL(path.join(root, 'content', name + '.js')).href)).default;
  const names = (fid) => { const f = figs[fid]; const s = new Set(); for (const e of f.els) { s.add(e.id); (e.g || []).forEach((g) => s.add(g)); } return s; };
  const chk = (where, fid, txt) => {
    if (!txt) return; const known = names(fid);
    for (const m of txt.matchAll(/\{([^:{}]+):([^{}]*)\}/g)) { for (const id of m[1].split('+')) if (!['k', 'q'].includes(id) && !known.has(id)) err(name, where, 'token id', id); }
    if (/\{[^}]*$/.test(txt.replace(/\{[^:{}]+:[^{}]*\}/g, ''))) err(name, where, 'unbalanced braces', txt);
  };
  const act = (where, fid, list) => { const known = names(fid); for (const a of list || []) { const id = a.replace(/^[+\-*~]/, '').split('=')[0]; if (!known.has(id)) err(name, where, 'action id', a); } };
  const exNums = [];
  C.slides.forEach((s, i) => {
    const w = `#${i + 1} ${s.kind} ${s.id || s.ch || ''}`;
    if (s.fig && !figs[s.fig]) err(name, w, 'no figure', s.fig);
    if (s.kind === 'theory') s.lines.forEach((l, j) => { for (const L of ['kz', 'ru', 'm']) chk(w + ' L' + j, s.fig, l[L]); act(w + ' L' + j, s.fig, l.fig); if (!l.m && (!l.kz || !l.ru)) err(name, w, 'line lang missing', j); });
    if (s.kind === 'example') {
      exNums.push(s.num);
      for (const L of ['kz', 'ru']) chk(w + ' text.' + L, s.fig, s.text[L]);
      s.steps.forEach((st, j) => { act(w + ' S' + j, s.fig, st.fig); if (!st.m && (!st.kz || !st.ru)) err(name, w, 'step lang', j); });
      if (!'ABCDE'.includes(s.answer.letter) || s.options['ABCDE'.indexOf(s.answer.letter)].replace(/\s/g, '') !== s.answer.text.replace(/\s/g, '')) err(name, w, 'answer/option mismatch', s.answer.letter, s.answer.text, s.options);
      if (!C.chapters[s.ch].ex.includes(s.num)) err(name, w, 'example not listed in chapter ex');
    }
    if (s.kind === 'summary') for (const r of s.rows) { const ch = C.chapters[r.ch]; const rest = ch.file.filter((n) => !ch.ex.includes(n)); if (JSON.stringify(rest) !== JSON.stringify(r.nums)) err(name, w, 'summary nums', r.ch, r.nums, 'expected', rest); }
    if (!s.notes || !s.notes.kz || !s.notes.ru) err(name, w, 'notes missing');
  });
  const all = Object.values(C.chapters).flatMap((c) => c.file).sort((a, b) => a - b);
  if (JSON.stringify(all) !== JSON.stringify(Array.from({ length: 20 }, (_, i) => i + 1))) err(name, 'chapters do not cover 1..20', all);
  console.log(name, 'slides', C.slides.length, 'examples', exNums.join(','));
}
console.log(bad ? `FAIL ${bad}` : 'OK');
process.exit(bad ? 1 : 0);
