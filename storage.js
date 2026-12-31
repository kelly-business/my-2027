/* Keeps the planner on this device. No account and no server: nothing typed here is sent anywhere. */
(() => {
  const KEY = 'my2027', listeners = new Set();
  let S = {};
  const read = () => { try { S = JSON.parse(localStorage.getItem(KEY) || '{}') } catch { S = {} } };
  const plain = v => v && typeof v === 'object' && !Array.isArray(v);
  const merge = (a, b) => { const o = { ...a }; for (const k in b) o[k] = plain(b[k]) ? merge(plain(o[k]) ? o[k] : {}, b[k]) : b[k]; return o };
  const tell = () => listeners.forEach(f => f());
  const save = next => {
    try { localStorage.setItem(KEY, JSON.stringify(next)) }
    catch { throw { code: 'quota_exceeded', message: 'This device is out of space.' } }
    S = next; tell();
  };
  const snap = p => ({ id: p.split('/').pop(), exists: p in S, data: () => S[p], metadata: { fromCache: false } });
  const inside = c => Object.keys(S).filter(p => p.slice(0, p.lastIndexOf('/')) === c).map(snap);
  const listen = make => next => { const f = () => next(make()); listeners.add(f); setTimeout(f); return () => listeners.delete(f) };
  const db = {
    doc: p => ({
      set: async d => save({ ...S, [p]: d }),
      update: async d => save({ ...S, [p]: merge(S[p] || {}, d) }),
      delete: async () => { const n = { ...S }; delete n[p]; save(n) },
      onSnapshot: listen(() => snap(p)),
    }),
    collection: c => ({ onSnapshot: listen(() => ({ docs: inside(c), metadata: { fromCache: false } })) }),
  };
  read();
  addEventListener('storage', e => { if (e.key === KEY) { read(); tell() } });
  window.planner = {
    use: async n => n === 'db' ? db : n === 'user' ? { id: async () => 'me' } : null,
    backup: () => JSON.stringify({ app: 'My 2027', saved: new Date().toISOString(), data: S }),
    restore(text) {                                    // swaps in a backup and returns a way to undo it
      const b = JSON.parse(text);
      if (b?.app !== 'My 2027' || !plain(b.data) || !Object.entries(b.data).every(([k, v]) => k.startsWith('data/users/me/') && plain(v))) throw new Error('not a backup');
      const old = S; save(b.data); return () => save(old);
    },
  };
  navigator.storage?.persist?.().catch(() => {});      // asks the browser not to clear it
  if ('serviceWorker' in navigator) {
    const had = navigator.serviceWorker.controller;    // a new version of the app shows by itself, unless something is being typed
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !document.querySelector('dialog[open]') && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) location.reload() });
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
})();
