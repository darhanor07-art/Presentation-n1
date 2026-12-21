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

const count = (s) => Object.keys(s.state.memo.juz30).length;

test('store: v1 local cache (status map) migrates: status 2 -> tick', () => {
  env({ local: { v: 1, days: {}, memo: { juz30: { 78: 2, 79: 2, 80: 1, 114: 2 }, yasin: 3, fath: 0, kahf: 0 }, meta: { memoFt: { 'juz30.78': 5, yasin: 9 }, memo: 9 } } });
  const s = createStore();
  s.init();
  assert.deepEqual(s.state.memo.juz30, { 78: 1, 79: 1, 114: 1 });
  assert.equal(s.state.memo.yasin, 3);
});

test('store: v2 local cache (juz30Count = N) ticks the last N surahs; ayah counts clamp', () => {
  env({ local: { v: 1, days: {}, memo: { juz30Count: 3, yasin: 999 } } });
  const s = createStore();
  s.init();
  assert.deepEqual(s.state.memo.juz30, { 112: 1, 113: 1, 114: 1 });
  assert.equal(s.state.memo.yasin, 83);
  s.setMemo({ juz30: { ...s.state.memo.juz30, 78: 1 } });
  assert.equal(count(s), 4);
  s.setMemo({ juz30: {} });
  assert.equal(count(s), 0); // белгілерді толық алып тастау juz30Count арқылы қайта тірілмейді
  assert.equal('juz30Count' in s.state.memo, false);
});

test('store: importJSON accepts v1 (map), v2 (count) and v4 (ticks) exports', () => {
  env();
  const s = createStore();
  s.init();
  assert.equal(s.importJSON(JSON.stringify({ days: {}, memo: { juz30: { 78: 2, 79: 2, 80: 2 }, yasin: 1 } })), null);
  assert.equal(count(s), 3);
  assert.equal(s.importJSON(JSON.stringify({ days: {}, memo: { juz30Count: 7, kahf: 4 } })), null);
  assert.equal(count(s), 7);
  assert.ok(s.state.memo.juz30[114]);
  assert.equal(s.importJSON(JSON.stringify({ days: {}, memo: { juz30: { 90: 1 }, fath: 29 } })), null);
  assert.deepEqual(s.state.memo.juz30, { 90: 1 });
  const out = JSON.parse(s.exportJSON());
  assert.deepEqual(out.memo.juz30, { 90: 1 });
  assert.equal(out.memo.fath, 29);
  assert.equal('juz30Count' in out.memo, false);
});

test('store: remote v1 / v2 memo docs are read as ticks; reading writes nothing', async () => {
  let e = env({ docs: { memo: { juz30: { 78: 2, 79: 2, 80: 1, 81: 2 }, yasin: 5, fath: 0, kahf: 0, t: 1000 } } });
  let s = createStore();
  s.init();
  await tick();
  assert.deepEqual(Object.keys(s.state.memo.juz30).sort(), ['78', '79', '81']);
  assert.equal(s.state.memo.yasin, 5);
  assert.equal(e.writes.length, 0);
  env({ docs: { memo: { juz30Count: 2, t: 1000 } } });
  s = createStore();
  s.init();
  await tick();
  assert.deepEqual(s.state.memo.juz30, { 113: 1, 114: 1 });
});

test('store: two devices tick different surahs - both survive; newer untick wins', async () => {
  // бұлт: екінші құрылғы 78 белгіледі (ft 100); жергілікті: 79 белгіленген (ft 200)
  env({
    local: { v: 1, days: {}, memo: { juz30: { 79: 1 }, yasin: 0 }, meta: { memoFt: { 'juz30.79': 200 }, memo: 200 } },
    docs: { memo: { juz30: { 78: 1 }, ft: { 'juz30.78': 100 }, t: 100 } },
  });
  const a = createStore();
  a.init();
  await tick();
  assert.deepEqual(Object.keys(a.state.memo.juz30).sort(), ['78', '79']);
  // жергілікті 78-ді жаңа ft-пен алып тастады (0), бұлттағы ескі белгі жеңбейді
  env({
    local: { v: 1, days: {}, memo: { juz30: {} }, meta: { memoFt: { 'juz30.78': 300 }, memo: 300 } },
    docs: { memo: { juz30: { 78: 1 }, ft: { 'juz30.78': 100 }, t: 100 } },
  });
  const b = createStore();
  b.init();
  await tick();
  assert.equal(count(b), 0);
});
