// Minimal chrome.* simulation (storage semantics: async, JSON copy, onChanged only for changed keys, cross-page)
(() => {
  if (window.chrome && window.chrome.__shim) return;
  const KEY = '__cnstore';
  const L = [];
  const load = () => JSON.parse(localStorage.getItem(KEY) || '{}');
  const copy = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
  const bc = new BroadcastChannel('cnstore');
  const emit = ch => L.forEach(l => l(copy(ch), 'local'));
  bc.onmessage = e => emit(e.data);
  const tick = () => new Promise(r => setTimeout(r, 3));
  const calls = { notifications: [], tabs: [] };
  const ev = () => { const a = []; return { addListener: f => a.push(f), _a: a }; };
  const local = {
    async get(keys) {
      await tick(); const s = load(); if (keys == null) return s;
      const arr = typeof keys === 'string' ? [keys] : Array.isArray(keys) ? keys : Object.keys(keys);
      const out = {}; arr.forEach(k => { if (k in s) out[k] = s[k]; }); return out;
    },
    async set(obj) {
      await tick(); const s = load(); const ch = {};
      for (const [k, v] of Object.entries(obj)) {
        const nv = copy(v);
        if (JSON.stringify(s[k]) !== JSON.stringify(nv)) ch[k] = { oldValue: s[k], newValue: nv };
        s[k] = nv;
      }
      localStorage.setItem(KEY, JSON.stringify(s));
      if (Object.keys(ch).length) {
        bc.postMessage(ch);
        if (localStorage.getItem('__order') === 'event-after') setTimeout(() => emit(ch), 4); else emit(ch);
      }
    },
    async remove(keys) {
      await tick(); const s = load(); const ch = {};
      (Array.isArray(keys) ? keys : [keys]).forEach(k => { if (k in s) { ch[k] = { oldValue: s[k] }; delete s[k]; } });
      localStorage.setItem(KEY, JSON.stringify(s));
      if (Object.keys(ch).length) { bc.postMessage(ch); emit(ch); }
    },
    async clear() { localStorage.removeItem(KEY); }
  };
  window.chrome = {
    __shim: true, __calls: calls,
    storage: { local, onChanged: { addListener: f => L.push(f) } },
    runtime: { getManifest: () => ({ version: '2.0.0' }), getURL: p => '/' + p, lastError: undefined,
               onInstalled: ev(), onStartup: ev(), onMessage: ev() },
    notifications: { create: (id, o, cb) => { calls.notifications.push({ id, ...o }); cb && cb(); }, clear(){}, onClicked: ev() },
    tabs: { create: async o => { calls.tabs.push(o); return {}; } },
    contextMenus: { create: (o, cb) => cb && cb(), removeAll: cb => cb && cb(), onClicked: ev() },
    alarms: { create(){}, get(n, cb) { cb && cb(undefined); }, onAlarm: ev() },
    scripting: { executeScript: async () => (window.__scriptResult === undefined ? Promise.reject(new Error('no script')) : [{ result: window.__scriptResult }]) }
  };
})();
