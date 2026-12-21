// Сақтау: artifact db (бұлт, жеке) + localStorage кэші. Жазулар кезекке қойылады.
import { isKey } from './dates.js';
import { normDoc, mergeDoc, sameBody } from './merge.js';

const LS_KEY = 'goldMarathon.v1';
const DEBOUNCE = 700;

const JUZ_TOTAL = 37;
const emptyMemo = () => ({ juz30Count: 0, yasin: 0, fath: 0, kahf: 0 });
/** v1 'juz30' картасынан ({нөмір: 0|1|2}) жатталған сүре санын шығарады. */
const legacyJuzCount = (map) => Object.values(map || {}).filter((v) => num(v) === 2).length;
const clampJuz = (x) => Math.max(0, Math.min(JUZ_TOTAL, Math.round(num(x))));
const clone = (o) => JSON.parse(JSON.stringify(o));
const num = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);

/**
 * @param {{onChange?:(info:object)=>void, onStatus?:(s:{kind:string,time:Date|null})=>void}} opts
 * status.kind: connecting | saving | saved | offline | local | quota | error
 */
export function createStore(opts = {}) {
  const onChange = opts.onChange || (() => {});
  const onStatusCb = opts.onStatus || (() => {});

  const state = { days: {}, settings: { months: null }, memo: emptyMemo() };
  const meta = { days: {}, ft: {}, memoFt: {}, settings: 0, memo: 0 };
  let mode = 'connecting'; // connecting | cloud | local
  let col = null;
  let ready = false; // бірінші snapshot келді
  let synced = false; // бірінші fromCache:false snapshot
  let loadTimer = 0;
  let unsub = null;
  let lastSaved = null;
  let statusKind = 'connecting';
  const queue = new Map(); // docId -> {timer, busy, dirty}
  let retryTimes = new Map();

  function setStatus(kind) {
    statusKind = kind;
    onStatusCb({ kind, time: lastSaved });
  }

  // ---------- localStorage ----------
  function loadLocal() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return;
      const o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return;
      if (o.days && typeof o.days === 'object') {
        for (const [k, row] of Object.entries(o.days)) if (isKey(k) && row && typeof row === 'object') state.days[k] = cleanRow(row);
      }
      if (o.settings && typeof o.settings === 'object') state.settings = { months: o.settings.months || null };
      if (o.memo && typeof o.memo === 'object') state.memo = cleanMemo(o.memo);
      if (o.meta) {
        Object.assign(meta.days, o.meta.days || {});
        Object.assign(meta.ft, o.meta.ft || {});
        for (const [k, t] of Object.entries(o.meta.memoFt || {})) if (!k.startsWith('juz30.')) meta.memoFt[k] = t; // v1 'juz30.<нөмір>' кілттері тасталады
        meta.settings = num(o.meta.settings);
        meta.memo = num(o.meta.memo);
      }
    } catch (e) { /* бүлінген кэш — елемейміз */ }
  }
  function saveLocal() {
    try {
      localStorage.setItem(LS_KEY, JSON.stringify({ v: 1, days: state.days, settings: state.settings, memo: state.memo, meta }));
    } catch (e) { /* толған немесе жабық */ }
  }

  function cleanRow(row) {
    const out = {};
    for (const [id, v] of Object.entries(row)) {
      const n = num(v);
      if (n > 0) out[id] = n;
    }
    return out;
  }
  function cleanMemo(m) {
    const out = emptyMemo();
    // көшу: juz30Count жоқ, бірақ v1 juz30 картасы бар болса — статусы 2 сүрелер саны
    if (m.juz30Count != null) out.juz30Count = clampJuz(m.juz30Count);
    else if (m.juz30 && typeof m.juz30 === 'object') out.juz30Count = clampJuz(legacyJuzCount(m.juz30));
    for (const k of ['yasin', 'fath', 'kahf']) out[k] = Math.max(0, Math.round(num(m[k])));
    return out;
  }

  const stamp = (prev) => Math.max(Date.now(), prev + 1);

  // ---------- docs ----------
  const memoFlat = () => {
    const v = { juz30Count: state.memo.juz30Count, yasin: state.memo.yasin, fath: state.memo.fath, kahf: state.memo.kahf };
    for (const k of Object.keys(meta.memoFt)) if (!(k in v) && !k.startsWith('juz30.')) v[k] = 0;
    return v;
  };
  const flatToMemo = (v) => {
    const m = emptyMemo();
    for (const [k, x] of Object.entries(v)) {
      if (k === 'juz30Count') m.juz30Count = clampJuz(x);
      else if (k in m) m[k] = Math.max(0, Math.round(num(x)));
    }
    return m;
  };

  /** Жергілікті құжат {v, ft, t} (v ішінде 0 мәндер де бар — өшіру де таралады). */
  function localDoc(id) {
    if (id === 'memo') return { v: memoFlat(), ft: { ...meta.memoFt }, t: meta.memo };
    const key = id.slice(4);
    const v = { ...(state.days[key] || {}) };
    const ft = { ...(meta.ft[key] || {}) };
    for (const k of Object.keys(ft)) if (!(k in v)) v[k] = 0;
    return { v, ft, t: meta.days[key] || 0 };
  }

  function docFor(id) {
    if (id === 'settings') return { months: clone(state.settings.months || {}), t: meta.settings };
    if (id === 'memo') {
      const d = normDoc(localDoc(id));
      const body = { ...flatToMemo(d.v), ft: d.ft, t: d.t };
      return body;
    }
    const key = id.slice(4);
    const d = normDoc(localDoc(id));
    return { d: key, v: d.v, ft: d.ft, t: d.t };
  }

  function remoteDoc(id, data) {
    if (id === 'memo') {
      const v = {};
      for (const k of ['juz30Count', 'yasin', 'fath', 'kahf']) if (k in data) v[k] = num(data[k]);
      // v1 бұлт құжаты: juz30Count жоқ, бірақ juz30 картасы бар — көшіреміз (ft уақыты құжат t-на тең)
      if (!('juz30Count' in data) && data.juz30 && typeof data.juz30 === 'object') v.juz30Count = clampJuz(legacyJuzCount(data.juz30));
      const ft = {};
      for (const [k, t] of Object.entries(data.ft || {})) if (!k.startsWith('juz30.')) ft[k] = t;
      return { v, ft, t: num(data.t) };
    }
    return { v: data.v || {}, ft: data.ft || {}, t: num(data.t) };
  }

  function applyRemote(id, data) {
    const t = num(data.t);
    if (id === 'settings') {
      if (t <= meta.settings) return false;
      state.settings = { months: data.months && Object.keys(data.months).length ? clone(data.months) : null };
      meta.settings = t;
      return true;
    }
    let key = null;
    if (id === 'memo') { /* */ } else if (id.startsWith('day_')) {
      key = isKey(data.d) ? data.d : id.slice(4);
      if (!isKey(key)) return false;
    } else return false;
    const local = localDoc(id);
    const remote = normDoc(remoteDoc(id, data));
    const merged = mergeDoc(local, remote);
    const changed = !sameBody(local, merged) || merged.t !== normDoc(local).t;
    if (changed) {
      if (id === 'memo') {
        state.memo = flatToMemo(merged.v);
        meta.memoFt = merged.ft;
        meta.memo = merged.t;
      } else {
        const row = cleanRow(merged.v);
        if (Object.keys(row).length) state.days[key] = row; else delete state.days[key];
        meta.ft[key] = merged.ft;
        meta.days[key] = merged.t;
      }
    }
    if (!sameBody(merged, remote)) schedule(id); // жергілікті өрістер жаңа — бұлтқа қайтарамыз
    return changed;
  }

  // ---------- write queue ----------
  function allIds() {
    return [...Object.keys(meta.days).map((k) => 'day_' + k), 'settings', 'memo'].filter((id) => (id === 'settings' ? meta.settings : id === 'memo' ? meta.memo : true));
  }

  function schedule(id) {
    saveLocal();
    if (mode === 'local') return;
    let q = queue.get(id);
    if (!q) { q = { timer: 0, busy: false, dirty: false }; queue.set(id, q); }
    q.dirty = true;
    clearTimeout(q.timer);
    if (!ready) return; // бірінші оқу жауап бергенше жазбаймыз
    q.timer = setTimeout(() => flushDoc(id), DEBOUNCE);
    setStatus('saving');
  }

  async function flushDoc(id) {
    const q = queue.get(id);
    if (!q || !q.dirty || !col || mode !== 'cloud') return;
    clearTimeout(q.timer);
    if (q.busy) return; // busy аяқталғаннан кейін қайта шақырады
    q.busy = true;
    q.dirty = false;
    try {
      await col.doc(id).set(docFor(id));
      retryTimes.delete(id);
    } catch (e) {
      handleError(e, id, q);
    } finally {
      q.busy = false;
      if (q.dirty && mode === 'cloud') q.timer = setTimeout(() => flushDoc(id), 50);
      refreshSavedStatus();
    }
  }

  function handleError(e, id, q) {
    const code = e && e.code;
    if (code === 'unavailable') {
      const n = retryTimes.get(id) || 0;
      if (n < 1) {
        retryTimes.set(id, n + 1);
        q.dirty = true;
        q.timer = setTimeout(() => flushDoc(id), 400 + Math.random() * 900);
      } else {
        retryTimes.delete(id);
        q.dirty = true; // келесі өзгерісте қайта жіберіледі
        statusKind = 'offline';
      }
    } else if (code === 'revoked' || code === 'not_granted' || code === 'capability_disabled') {
      goLocal();
    } else if (code === 'quota_exceeded') {
      statusKind = 'quota';
    } else {
      statusKind = 'error';
      console.warn('db write failed', code, e && e.message);
    }
  }

  function anyPending() {
    for (const q of queue.values()) if (q.dirty || q.busy) return true;
    return false;
  }

  function refreshSavedStatus() {
    if (mode === 'local') return setStatus('local');
    if (statusKind === 'offline' || statusKind === 'quota' || statusKind === 'error') return setStatus(statusKind);
    if (anyPending()) return setStatus('saving');
    if (mode === 'cloud' && synced) { lastSaved = new Date(); return setStatus('saved'); }
    setStatus(mode === 'cloud' ? 'connecting' : statusKind);
  }

  function flushAll() {
    if (mode !== 'cloud' || !ready) { saveLocal(); return; }
    for (const [id, q] of queue) if (q.dirty) { clearTimeout(q.timer); flushDoc(id); }
  }

  function goLocal() {
    mode = 'local';
    clearTimeout(loadTimer);
    if (unsub) { try { unsub(); } catch (e) { /* */ } unsub = null; }
    saveLocal();
    setStatus('local');
  }

  // ---------- db ----------
  function onSnap(snap) {
    if (mode === 'local') return;
    const fromCache = !!(snap.metadata && snap.metadata.fromCache);
    let changed = false;
    if (!fromCache) ready = true;
    for (const d of snap.docs || []) {
      if (!d.exists) continue;
      let data;
      try { data = d.data(); } catch (e) { continue; }
      if (data && applyRemote(d.id, data)) changed = true;
    }
    if (!fromCache) {
      ready = true;
      clearTimeout(loadTimer);
      if (!synced) {
        synced = true;
        // жергілікті жаңа жазбаларды бұлтқа жіберу
        const remote = new Map((snap.docs || []).filter((d) => d.exists).map((d) => [d.id, num(d.data().t)]));
        for (const id of allIds()) {
          const t = id === 'settings' ? meta.settings : id === 'memo' ? meta.memo : meta.days[id.slice(4)] || 0;
          if (t && !remote.has(id)) schedule(id);
        }
      }
      if (statusKind === 'offline' || statusKind === 'connecting') statusKind = 'saved';
    }
    if (changed) { saveLocal(); onChange({ source: 'remote' }); }
    for (const [id, q] of queue) if (q.dirty && !q.busy && !q.timer) q.timer = setTimeout(() => flushDoc(id), DEBOUNCE);
    refreshSavedStatus();
  }

  function onErr(e) {
    clearTimeout(loadTimer);
    const code = e && e.code;
    if (code === 'revoked' || code === 'not_granted' || code === 'capability_disabled') return goLocal();
    statusKind = code === 'quota_exceeded' ? 'quota' : 'offline';
    setStatus(statusKind);
  }

  async function connect() {
    try {
      if (!window.claude || typeof window.claude.use !== 'function') return goLocal();
      const db = await window.claude.use('db');
      const user = await window.claude.use('user');
      const uid = user && typeof user.id === 'function' ? await user.id() : null;
      if (!db || !uid) return goLocal();
      col = db.collection('data/users/' + uid);
      mode = 'cloud';
      setStatus('connecting');
      loadTimer = setTimeout(() => { if (!synced) { statusKind = 'offline'; setStatus('offline'); } }, 10000);
      unsub = col.onSnapshot(onSnap, onErr);
    } catch (e) {
      goLocal();
    }
  }

  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushAll(); });
  window.addEventListener('pagehide', flushAll);

  // ---------- public API ----------
  function setValue(key, normId, value) {
    const row = state.days[key] || {};
    const prev = num(row[normId]);
    const v = Math.max(0, Math.round(num(value) * 4) / 4);
    if (v === prev) return prev;
    const next = { ...row };
    if (v > 0) next[normId] = v; else delete next[normId];
    if (Object.keys(next).length) state.days[key] = next; else delete state.days[key];
    meta.days[key] = stamp(meta.days[key] || 0);
    (meta.ft[key] ||= {})[normId] = stamp((meta.ft[key][normId] || 0));
    schedule('day_' + key);
    return prev;
  }

  function setMonths(months) {
    state.settings = { months: clone(months) };
    meta.settings = stamp(meta.settings);
    schedule('settings');
  }

  function setMemo(patch) {
    const before = memoFlat();
    state.memo = cleanMemo({ ...state.memo, ...patch });
    const after = memoFlat();
    for (const k of new Set([...Object.keys(before), ...Object.keys(after)])) {
      if ((before[k] || 0) !== (after[k] || 0)) meta.memoFt[k] = stamp(meta.memoFt[k] || 0);
    }
    for (const k of Object.keys(meta.memoFt)) if (!(k in after)) after[k] = 0;
    meta.memo = stamp(meta.memo);
    schedule('memo');
  }

  function exportJSON() {
    return JSON.stringify({ app: 'gold-marathon', v: 1, days: state.days, settings: state.settings, memo: state.memo }, null, 1);
  }

  /** @returns {string|null} қате мәтіні немесе null */
  function importJSON(text) {
    let o;
    try { o = JSON.parse(text); } catch (e) { return 'JSON оқылмады'; }
    if (!o || typeof o !== 'object' || typeof o.days !== 'object' || o.days === null) return 'Деректер пішімі дұрыс емес';
    const days = {};
    for (const [k, row] of Object.entries(o.days)) {
      if (!isKey(k) || !row || typeof row !== 'object') return 'Күн кілті қате: ' + k;
      const r = cleanRow(row);
      if (Object.keys(r).length) days[k] = r;
    }
    const oldKeys = Object.keys(state.days);
    state.days = days;
    const t = Date.now();
    let n = 0;
    for (const k of new Set([...oldKeys, ...Object.keys(days)])) {
      meta.days[k] = t + n++;
      const ft = meta.ft[k] || (meta.ft[k] = {});
      for (const f of new Set([...Object.keys(ft), ...Object.keys(days[k] || {})])) ft[f] = t + n;
    }
    state.settings = { months: o.settings && o.settings.months ? clone(o.settings.months) : null };
    meta.settings = t + n++;
    const oldFlat = memoFlat();
    state.memo = cleanMemo(o.memo || {});
    for (const k of new Set([...Object.keys(oldFlat), ...Object.keys(memoFlat())])) meta.memoFt[k] = t + n;
    meta.memo = t + n++;
    for (const id of allIds()) schedule(id);
    saveLocal();
    onChange({ source: 'import' });
    return null;
  }

  function init() {
    loadLocal();
    setStatus('connecting');
    connect();
  }

  return {
    state,
    init,
    setValue,
    setMonths,
    setMemo,
    exportJSON,
    importJSON,
    flush: flushAll,
    get mode() { return mode; },
    get status() { return { kind: statusKind, time: lastSaved }; },
  };
}
