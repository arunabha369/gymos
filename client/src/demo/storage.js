// The demo can run inside sandboxed frames where localStorage may be missing.
try { window.localStorage.getItem('x'); } catch {
  const m = new Map();
  const s = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear(), key: (i) => [...m.keys()][i] ?? null, get length() { return m.size; } };
  try { Object.defineProperty(window, 'localStorage', { value: s, configurable: true }); } catch { /* ignore */ }
}
