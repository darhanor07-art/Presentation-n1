// window.claude-тің жад ішіндегі имитациясы (db + user + ui ішкі жиыны). Тек Playwright-та page.addInitScript арқылы енгізіледі.
// Деректер sessionStorage-та сақталады, сондықтан бетті қайта жүктегенде қалады.

function install() {
  const KEY = '__mockClaudeDB';
  const data = JSON.parse(sessionStorage.getItem(KEY) || '{}'); // { path: { id: obj } }
  const subs = new Map(); // path -> Set(fn)
  const save = () => sessionStorage.setItem(KEY, JSON.stringify(data));
  const copy = (o) => JSON.parse(JSON.stringify(o));
  const meta = { fromCache: false, hasPendingWrites: false };
  const docSnap = (id, obj) => ({ id, exists: obj !== undefined, data: () => (obj === undefined ? undefined : Object.freeze(copy(obj))), metadata: { ...meta } });
  const colSnap = (path) => {
    const docs = Object.entries(data[path] || {}).map(([id, o]) => docSnap(id, o));
    return { docs, size: docs.length, empty: docs.length === 0, metadata: { ...meta }, docChanges: () => [] };
  };
  const emit = (path) => {
    for (const s of subs.get(path) || []) setTimeout(() => s.next(colSnap(path)), 5);
  };
  const stats = { writes: 0, snapshots: 0 };
  const badId = (id) => !/^[A-Za-z0-9_\-.~:@+]+$/.test(id);

  function collection(path) {
    if (path.split('/').length % 2 === 0) throw Object.assign(new Error('not a collection'), { code: 'invalid_argument' });
    return {
      doc(id) {
        if (badId(id)) throw Object.assign(new Error('bad id'), { code: 'invalid_argument' });
        const get = () => (data[path] || {})[id];
        return {
          id,
          async get() { return docSnap(id, get()); },
          async set(obj) {
            await new Promise((r) => setTimeout(r, 10));
            stats.writes++;
            (data[path] ||= {})[id] = copy(obj);
            save(); emit(path);
          },
          async update(obj) {
            if (get() === undefined) throw Object.assign(new Error('not found'), { code: 'not_found' });
            data[path][id] = { ...data[path][id], ...copy(obj) };
            stats.writes++;
            save(); emit(path);
          },
          async delete() { if (data[path]) delete data[path][id]; save(); emit(path); },
          onSnapshot(next) {
            const s = { next };
            setTimeout(() => next(docSnap(id, get())), 5);
            return () => {};
          },
        };
      },
      onSnapshot(next, error) {
        const set = subs.get(path) || new Set();
        subs.set(path, set);
        const s = { next, error };
        set.add(s);
        stats.snapshots++;
        setTimeout(() => next(colSnap(path)), 20);
        return () => set.delete(s);
      },
    };
  }

  const db = { collection };
  const user = { id: async () => 'mockuser1' };
  window.claude = {
    use: async (name) => {
      await new Promise((r) => setTimeout(r, 15));
      if (name === 'db') return db;
      if (name === 'user') return user;
      if (name === 'ui') return {};
      return null;
    },
  };
  const MP = 'data/users/mockuser1';
  // «Екінші құрылғы» бұлтқа тікелей құжат жазады
  const put = (id, obj) => { (data[MP] ||= {})[id] = copy(obj); save(); emit(MP); };
  window.__mockClaude = { data, stats, put, reset() { sessionStorage.removeItem(KEY); } };
}

/** page.addInitScript(mockSource) */
export const mockSource = `(${install.toString()})();`;
