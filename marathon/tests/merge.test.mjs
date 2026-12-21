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

// ---------- store: juz30Count көшуі (v1 juz30 картасы -> сан) ----------
const { createStore } = await import('../js/store.js');

function env({ local, docs } = {}) {
  const ls = new Map();
  if (local) ls.set('goldMarathon.v1', JSON.stringify(local));
  globalThis.localStorage = { getItem: (k) => (ls.has(k) ? ls.get(k) : null), setItem: (k, v) => ls.set(k, String(v)), removeItem: (k) => ls.delete(k) };
  globalThis.document = { addEventListener() {}, visibilityState: 'visible' };
  const writes = [];
  globalThis.window = {
    addEventListener() {},
    claude: docs && {
      use: async (name) => (name === 'user' ? { id: async () => 'u1' } : {
        collection: () => ({
          onSnapshot(next) {
            setTimeout(() => next({ docs: Object.entries(docs).map(([id, o]) => ({ id, exists: true, data: () => o, metadata: {} })), metadata: { fromCache: false } }), 5);
            return () => {};
          },
          doc: (id) => ({ set: async (o) => { writes.push([id, o]); } }),
        }),
      }),
    },
  };
  return { writes };
}
const tick = (ms = 60) => new Promise((r) => setTimeout(r, ms));

test('store: v1 local cache with juz30 map migrates to juz30Count', () => {
  env({ local: { v: 1, days: {}, memo: { juz30: { 78: 2, 79: 2, 80: 1, 114: 2 }, yasin: 3, fath: 0, kahf: 0 }, meta: { memoFt: { 'juz30.78': 5, yasin: 9 }, memo: 9 } } });
  const s = createStore();
  s.init();
  assert.equal(s.state.memo.juz30Count, 3);
  assert.equal(s.state.memo.yasin, 3);
  assert.equal('juz30' in s.state.memo, false);
});

test('store: v2 local cache keeps juz30Count and clamps it', () => {
  env({ local: { v: 1, days: {}, memo: { juz30Count: 12, yasin: 0 } } });
  const s = createStore();
  s.init();
  assert.equal(s.state.memo.juz30Count, 12);
  s.setMemo({ juz30Count: 50 });
  assert.equal(s.state.memo.juz30Count, 37);
  s.setMemo({ juz30Count: -1 });
  assert.equal(s.state.memo.juz30Count, 0);
});

test('store: importJSON accepts v1 (juz30 map) and v2 (juz30Count) exports', () => {
  env();
  const s = createStore();
  s.init();
  assert.equal(s.importJSON(JSON.stringify({ days: {}, memo: { juz30: { 78: 2, 79: 2, 80: 2 }, yasin: 1 } })), null);
  assert.equal(s.state.memo.juz30Count, 3);
  assert.equal(s.importJSON(JSON.stringify({ days: {}, memo: { juz30Count: 7, kahf: 4 } })), null);
  assert.equal(s.state.memo.juz30Count, 7);
  const out = JSON.parse(s.exportJSON());
  assert.equal(out.memo.juz30Count, 7);
  assert.equal('juz30' in out.memo, false);
});

test('store: remote v1 memo doc (juz30 map) is read as juz30Count', async () => {
  const { writes } = env({ docs: { memo: { juz30: { 78: 2, 79: 2, 80: 1, 81: 2 }, yasin: 5, fath: 0, kahf: 0, t: 1000 } } });
  const s = createStore();
  s.init();
  await tick();
  assert.equal(s.state.memo.juz30Count, 3);
  assert.equal(s.state.memo.yasin, 5);
  assert.equal(writes.length, 0); // оқу ештеңе жазбайды
});

test('store: remote v2 memo doc and newer local juz30Count wins per field', async () => {
  env({ docs: { memo: { juz30Count: 20, yasin: 5, ft: { juz30Count: 100, yasin: 100 }, t: 100 } } });
  const a = createStore();
  a.init();
  await tick();
  assert.equal(a.state.memo.juz30Count, 20);
  // жергілікті жаңа мән (ft үлкен) ескі бұлт құжатынан басым
  env({
    local: { v: 1, days: {}, memo: { juz30Count: 10, yasin: 0 }, meta: { memoFt: { juz30Count: 5000, yasin: 1 }, memo: 5000 } },
    docs: { memo: { juz30: { 78: 2 }, yasin: 5, t: 1000 } },
  });
  const b = createStore();
  b.init();
  await tick();
  assert.equal(b.state.memo.juz30Count, 10);
  assert.equal(b.state.memo.yasin, 5); // басқа өріс бұлттан келді
});
