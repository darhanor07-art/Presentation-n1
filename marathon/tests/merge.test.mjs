import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeDoc, normDoc, sameBody } from '../js/merge.js';

test('disjoint fields from two devices both survive', () => {
  const a = { v: { quran: 10 }, ft: { quran: 100 }, t: 100 };
  const b = { v: { salawat: 100 }, ft: { salawat: 200 }, t: 200 };
  const m = mergeDoc(b, a);
  assert.deepEqual(m.v, { quran: 10, salawat: 100 });
  assert.equal(m.t, 200);
  assert.deepEqual(mergeDoc(a, b).v, m.v);
});

test('newer value wins per field; tie goes to remote', () => {
  const l = { v: { quran: 5, kitap: 7 }, ft: { quran: 300, kitap: 100 }, t: 300 };
  const r = { v: { quran: 9, kitap: 8 }, ft: { quran: 200, kitap: 200 }, t: 200 };
  const m = mergeDoc(l, r);
  assert.equal(m.v.quran, 5);
  assert.equal(m.v.kitap, 8);
  const tie = mergeDoc({ v: { a: 1 }, ft: { a: 5 }, t: 5 }, { v: { a: 2 }, ft: { a: 5 }, t: 5 });
  assert.equal(tie.v.a, 2);
});

test('cleared field (0, newer ft) beats older non-zero', () => {
  const l = { v: { quran: 0 }, ft: { quran: 500 }, t: 500 };
  const r = { v: { quran: 10 }, ft: { quran: 100 }, t: 100 };
  assert.equal(mergeDoc(l, r).v.quran, 0);
  assert.equal(mergeDoc(r, l).v.quran, 0);
  // кері жағдай: ескі өшіру жаңа мәнді өшірмейді
  assert.equal(mergeDoc({ v: { quran: 0 }, ft: { quran: 50 }, t: 50 }, r).v.quran, 10);
});

test('old docs without ft are treated as all-fields-at-t', () => {
  const old = { v: { quran: 10, kitap: 5 }, t: 100 };
  assert.deepEqual(normDoc(old).ft, { quran: 100, kitap: 100 });
  const dev = { v: { quran: 20 }, ft: { quran: 150 }, t: 150 };
  const m = mergeDoc(dev, old);
  assert.deepEqual(m.v, { quran: 20, kitap: 5 });
  assert.equal(m.t, 150);
  assert.equal(sameBody(m, m), true);
  assert.equal(sameBody(m, old), false);
});
