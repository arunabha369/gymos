// Safe storage: some browsers and sandboxed frames refuse localStorage, so fall back to memory.
const mem = new Map();
const ls = () => { try { const s = window.localStorage; s.getItem('_'); return s; } catch { return null; } };
export const store = {
  get(k) { try { const s = ls(); if (s) return s.getItem(k); } catch { /* fall through */ } return mem.has(k) ? mem.get(k) : null; },
  set(k, v) { mem.set(k, String(v)); try { ls()?.setItem(k, v); } catch { /* ignore */ } },
  remove(k) { mem.delete(k); try { ls()?.removeItem(k); } catch { /* ignore */ } },
};
